import asyncio
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import html
import re
from typing import Any, List, Optional, Sequence

from bs4 import BeautifulSoup
import httpx

from app.ingestion.config_companies import CompanySeed, get_company_seeds
from app.ingestion.location_normalizer import normalize_location
from app.services.nlp_service import extract_skills

INDIAN_CITIES = (
    "Bengaluru",
    "Delhi NCR",
    "Hyderabad",
    "Pune",
    "Mumbai",
    "Chennai",
    "Kolkata",
    "Ahmedabad",
    "Jaipur",
    "Kochi",
    "Indore",
)


@dataclass
class IngestedJob:
    external_id: str
    source: str
    company_name: str
    title: str
    normalized_title: str
    location: str
    city: Optional[str]
    country: str
    is_india_job: bool
    remote_type: str
    department: Optional[str]
    description_raw: str
    description_clean: str
    required_skills: List[str]
    salary_range: Optional[str]
    apply_url: str
    content_hash: str
    posted_at: Optional[datetime]


def clean_html_bs4(raw_html: Optional[str]) -> str:
    """Strip HTML tags cleanly using BeautifulSoup and normalize whitespace."""
    if not raw_html:
        return ""
    unescaped = html.unescape(raw_html)
    if "<" not in unescaped:
        return re.sub(r"\n{3,}", "\n\n", unescaped).strip()

    soup = BeautifulSoup(unescaped, "html.parser")
    for tag in soup(["script", "style"]):
        tag.decompose()
    text = soup.get_text(separator="\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def normalize_job_title(title: str) -> str:
    cleaned = re.sub(r"\([^)]*\)", "", title.lower())
    cleaned = re.sub(r"[^a-z0-9\s/+.#-]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def compute_content_hash(
    company_name: str, normalized_title: str, city: Optional[str], country: str
) -> str:
    key = "|".join([
        company_name.strip().lower(),
        normalized_title.strip().lower(),
        (city or "").strip().lower(),
        country.strip().lower(),
    ])
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def parse_datetime_safe(value: Any) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, (int, float)):
        ts = value / 1000.0 if value > 1e12 else float(value)
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    return None


def extract_job_skills(title: str, description_clean: str, extra_tags: Sequence[str] = ()) -> List[str]:
    extracted = extract_skills(f"{title}\n{description_clean}")
    tags = [t.strip().lower() for t in extra_tags if isinstance(t, str) and 1 < len(t.strip()) <= 32]
    return list(dict.fromkeys([*extracted, *tags]))[:18]


def _prioritize_items(items: list[dict], get_loc, get_title, limit: int) -> list[dict]:
    """Select India roles first on global company boards, then engineering/AI roles."""
    india_re = re.compile(
        r"\b(?:india|bengaluru|bangalore|blr|pune|hyderabad|mumbai|chennai|gurgaon|gurugram|noida|delhi)\b",
        re.IGNORECASE,
    )
    tech_re = re.compile(
        r"\b(?:engineer|developer|software|backend|frontend|fullstack|full-stack|ml|ai|data|devops|sre|platform|security|cloud|product)\b",
        re.IGNORECASE,
    )

    def sort_key(item: dict) -> tuple[int, int]:
        loc = get_loc(item) or ""
        title = get_title(item) or ""
        return (0 if india_re.search(loc) else 1, 0 if tech_re.search(title) else 1)

    return sorted(items, key=sort_key)[:limit]


def _make_ingested_job(
    *,
    external_id: str,
    source: str,
    company_name: str,
    title: str,
    raw_location: Optional[str],
    description_raw: str,
    description_clean: str,
    apply_url: str,
    department: Optional[str] = None,
    salary_range: Optional[str] = None,
    posted_at: Optional[datetime] = None,
    remote_hint: Optional[bool] = None,
    workplace_type: Optional[str] = None,
    extra_tags: Sequence[str] = (),
) -> IngestedJob:
    norm_loc = normalize_location(
        raw_location,
        description=description_clean,
        remote_hint=remote_hint,
        workplace_type=workplace_type,
        source=source,
    )
    norm_title = normalize_job_title(title)
    return IngestedJob(
        external_id=external_id,
        source=source,
        company_name=company_name.strip(),
        title=title.strip(),
        normalized_title=norm_title,
        location=norm_loc.location,
        city=norm_loc.city,
        country=norm_loc.country,
        is_india_job=norm_loc.is_india_job,
        remote_type=norm_loc.remote_type,
        department=department,
        description_raw=description_raw[:15000],
        description_clean=description_clean[:8000],
        required_skills=extract_job_skills(title, description_clean, extra_tags=extra_tags),
        salary_range=salary_range,
        apply_url=apply_url,
        content_hash=compute_content_hash(company_name, norm_title, norm_loc.city, norm_loc.country),
        posted_at=posted_at,
    )


async def fetch_greenhouse_company(
    client: httpx.AsyncClient, seed: CompanySeed, limit: int = 20
) -> List[IngestedJob]:
    url = f"https://boards-api.greenhouse.io/v1/boards/{seed.slug}/jobs?content=true"
    resp = await client.get(url, timeout=25.0)
    resp.raise_for_status()
    raw_jobs = resp.json().get("jobs", [])

    selected = _prioritize_items(
        raw_jobs,
        get_loc=lambda j: (j.get("location") or {}).get("name", "") if isinstance(j.get("location"), dict) else "",
        get_title=lambda j: j.get("title", ""),
        limit=limit,
    )

    out: List[IngestedJob] = []
    for item in selected:
        title = (item.get("title") or "").strip()
        desc_raw = item.get("content") or ""
        desc_clean = clean_html_bs4(desc_raw)
        if not title or not desc_clean:
            continue
        loc_obj = item.get("location") or {}
        raw_loc = loc_obj.get("name") if isinstance(loc_obj, dict) else None
        depts = item.get("departments") or []
        dept = depts[0].get("name") if depts and isinstance(depts[0], dict) else None
        out.append(
            _make_ingested_job(
                external_id=f"greenhouse_{seed.slug}_{item.get('id')}",
                source="greenhouse",
                company_name=item.get("company_name") or seed.company_name,
                title=title,
                raw_location=raw_loc,
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=item.get("absolute_url") or "",
                department=dept,
                posted_at=parse_datetime_safe(item.get("updated_at") or item.get("first_published")),
            )
        )
    return out


async def fetch_lever_company(
    client: httpx.AsyncClient, seed: CompanySeed, limit: int = 20
) -> List[IngestedJob]:
    url = f"https://api.lever.co/v0/postings/{seed.slug}?mode=json"
    resp = await client.get(url, timeout=25.0)
    resp.raise_for_status()
    raw_jobs = resp.json()
    if not isinstance(raw_jobs, list):
        return []

    selected = _prioritize_items(
        raw_jobs,
        get_loc=lambda j: (j.get("categories") or {}).get("location", ""),
        get_title=lambda j: j.get("text", ""),
        limit=limit,
    )

    out: List[IngestedJob] = []
    for item in selected:
        title = (item.get("text") or "").strip()
        desc_raw = item.get("description") or item.get("descriptionPlain") or ""
        desc_plain = (item.get("descriptionPlain") or "").strip() or clean_html_bs4(desc_raw)
        lists_text = "\n".join(
            f"{sec.get('text', '')}: {clean_html_bs4(sec.get('content', ''))}"
            for sec in (item.get("lists") or [])
            if isinstance(sec, dict)
        )
        desc_clean = f"{desc_plain}\n\n{lists_text}".strip() if lists_text else desc_plain
        if not title or not desc_clean:
            continue

        cats = item.get("categories") or {}
        raw_loc = cats.get("location")
        dept = cats.get("department") or cats.get("team")
        out.append(
            _make_ingested_job(
                external_id=f"lever_{seed.slug}_{item.get('id')}",
                source="lever",
                company_name=seed.company_name,
                title=title,
                raw_location=raw_loc,
                description_raw=desc_raw or desc_clean,
                description_clean=desc_clean,
                apply_url=item.get("hostedUrl") or item.get("applyUrl") or "",
                department=dept,
                posted_at=parse_datetime_safe(item.get("createdAt")),
                workplace_type=item.get("workplaceType"),
            )
        )
    return out


async def fetch_ashby_company(
    client: httpx.AsyncClient, seed: CompanySeed, limit: int = 20
) -> List[IngestedJob]:
    url = f"https://api.ashbyhq.com/posting-api/job-board/{seed.slug}?includeCompensation=true"
    resp = await client.get(url, timeout=25.0)
    resp.raise_for_status()
    raw_jobs = [j for j in resp.json().get("jobs", []) if j.get("isListed", True)]

    selected = _prioritize_items(
        raw_jobs,
        get_loc=lambda j: j.get("location", ""),
        get_title=lambda j: j.get("title", ""),
        limit=limit,
    )

    out: List[IngestedJob] = []
    for item in selected:
        title = (item.get("title") or "").strip()
        desc_raw = item.get("descriptionHtml") or item.get("descriptionPlain") or ""
        desc_clean = (item.get("descriptionPlain") or "").strip() or clean_html_bs4(desc_raw)
        if not title or not desc_clean:
            continue

        comp = item.get("compensation") or {}
        salary_range = comp.get("compensationTierSummary") if isinstance(comp, dict) else None
        out.append(
            _make_ingested_job(
                external_id=f"ashby_{seed.slug}_{item.get('id')}",
                source="ashby",
                company_name=seed.company_name,
                title=title,
                raw_location=item.get("location"),
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=item.get("jobUrl") or item.get("applyUrl") or "",
                department=item.get("department") or item.get("team"),
                salary_range=salary_range,
                posted_at=parse_datetime_safe(item.get("publishedAt")),
                remote_hint=item.get("isRemote"),
                workplace_type=item.get("workplaceType"),
            )
        )
    return out


async def fetch_remotive_jobs(client: httpx.AsyncClient, limit: int = 25) -> List[IngestedJob]:
    url = f"https://remotive.com/api/remote-jobs?category=software-dev&limit={limit}"
    resp = await client.get(url, timeout=25.0)
    resp.raise_for_status()
    raw_jobs = resp.json().get("jobs", [])

    out: List[IngestedJob] = []
    for item in raw_jobs[:limit]:
        title = (item.get("title") or "").strip()
        desc_raw = item.get("description") or ""
        desc_clean = clean_html_bs4(desc_raw)
        if not title or not desc_clean:
            continue
        out.append(
            _make_ingested_job(
                external_id=f"remotive_{item.get('id')}",
                source="remotive",
                company_name=item.get("company_name") or "Remote Startup",
                title=title,
                raw_location=item.get("candidate_required_location") or "Worldwide",
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=item.get("url") or "",
                department=item.get("category"),
                salary_range=(item.get("salary") or "").strip() or None,
                posted_at=parse_datetime_safe(item.get("publication_date")),
                remote_hint=True,
                extra_tags=item.get("tags") or [],
            )
        )
    return out


async def fetch_arbeitnow_jobs(client: httpx.AsyncClient, limit: int = 25) -> List[IngestedJob]:
    url = "https://www.arbeitnow.com/api/job-board-api"
    resp = await client.get(url, timeout=25.0)
    resp.raise_for_status()
    raw_jobs = resp.json().get("data", [])

    out: List[IngestedJob] = []
    for item in raw_jobs[:limit]:
        title = (item.get("title") or "").strip()
        desc_raw = item.get("description") or ""
        desc_clean = clean_html_bs4(desc_raw)
        if not title or not desc_clean:
            continue
        out.append(
            _make_ingested_job(
                external_id=f"arbeitnow_{item.get('slug')}",
                source="arbeitnow",
                company_name=item.get("company_name") or "Tech Company",
                title=title,
                raw_location=item.get("location") or "Remote",
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=item.get("url") or "",
                posted_at=parse_datetime_safe(item.get("created_at")),
                remote_hint=bool(item.get("remote")),
                extra_tags=item.get("tags") or [],
            )
        )
    return out


async def fetch_core_sources(
    providers: Optional[Sequence[str]] = None,
    limit_per_board: int = 18,
) -> tuple[List[IngestedJob], List[str], set[str]]:
    """Fetch Greenhouse, Ashby, Lever, Remotive, and Arbeitnow concurrently with error isolation."""
    selected = {p.lower() for p in (providers or ("greenhouse", "lever", "ashby", "remotive", "arbeitnow"))}
    seeds = get_company_seeds()

    headers = {"User-Agent": "IntelliResume-JobAggregator/2.0"}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        tasks = []
        meta: list[tuple[str, str]] = []

        for seed in seeds:
            if seed.provider not in selected:
                continue
            meta.append((seed.provider, f"{seed.provider}:{seed.slug}"))
            if seed.provider == "greenhouse":
                tasks.append(fetch_greenhouse_company(client, seed, limit=limit_per_board))
            elif seed.provider == "lever":
                tasks.append(fetch_lever_company(client, seed, limit=limit_per_board))
            elif seed.provider == "ashby":
                tasks.append(fetch_ashby_company(client, seed, limit=limit_per_board))

        if "remotive" in selected:
            meta.append(("remotive", "remotive:software-dev"))
            tasks.append(fetch_remotive_jobs(client, limit=25))

        if "arbeitnow" in selected:
            meta.append(("arbeitnow", "arbeitnow:job-board-api"))
            tasks.append(fetch_arbeitnow_jobs(client, limit=25))

        results = await asyncio.gather(*tasks, return_exceptions=True)

    jobs: List[IngestedJob] = []
    errors: List[str] = []
    succeeded_sources: set[str] = set()
    failed_sources: set[str] = set()

    for (prov, label), res in zip(meta, results):
        if isinstance(res, Exception):
            errors.append(f"{label}: {res}")
            failed_sources.add(prov)
        else:
            jobs.extend(res)
            succeeded_sources.add(prov)

    # Only mark a source eligible for expiry cleanup if all boards for that source succeeded.
    cleanly_synced_sources = succeeded_sources - failed_sources
    return jobs, errors, cleanly_synced_sources
