import asyncio
import hashlib
import html
import json
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional, Sequence

import httpx
from sqlalchemy.orm import Session

from app.models.models import Job
from app.services.matching_service import get_model
from app.services.nlp_service import extract_skills
from app.vector.qdrant_service import qdrant_db


class _HTMLTextExtractor(HTMLParser):
    """Minimal stdlib HTML-to-text converter preserving basic line breaks."""

    BLOCK_TAGS = {"p", "br", "li", "div", "h1", "h2", "h3", "h4", "tr"}

    def __init__(self) -> None:
        super().__init__()
        self._parts: List[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "li":
            self._parts.append("\n- ")
        elif tag.lower() in self.BLOCK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() in self.BLOCK_TAGS:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        self._parts.append(data)

    def get_text(self) -> str:
        raw = html.unescape("".join(self._parts))
        lines = [re.sub(r"[ \t]+", " ", line).strip() for line in raw.splitlines()]
        cleaned = "\n".join(line for line in lines if line)
        return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def clean_html(raw_html: Optional[str]) -> str:
    """Convert raw HTML job descriptions into clean readable plain text."""
    if not raw_html:
        return ""
    text = html.unescape(raw_html)
    if "<" not in text:
        return re.sub(r"\s+\n", "\n", text).strip()
    parser = _HTMLTextExtractor()
    parser.feed(text)
    parser.close()
    return parser.get_text()


def _parse_datetime(value: Any) -> Optional[datetime]:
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


@dataclass
class SourceBoard:
    provider: str
    slug: str
    company_name: str


DEFAULT_ATS_BOARDS: List[SourceBoard] = [
    SourceBoard(provider="greenhouse", slug="stripe", company_name="Stripe"),
    SourceBoard(provider="greenhouse", slug="anthropic", company_name="Anthropic"),
    SourceBoard(provider="greenhouse", slug="figma", company_name="Figma"),
    SourceBoard(provider="ashby", slug="linear", company_name="Linear"),
    SourceBoard(provider="ashby", slug="ramp", company_name="Ramp"),
    SourceBoard(provider="lever", slug="spotify", company_name="Spotify"),
    SourceBoard(provider="lever", slug="palantir", company_name="Palantir"),
]

SUPPORTED_PROVIDERS = ("greenhouse", "ashby", "lever", "remotive", "arbeitnow")


@dataclass
class NormalizedJob:
    title: str
    company_name: str
    location: str
    is_remote: bool
    employment_type: Optional[str]
    department: Optional[str]
    salary_text: Optional[str]
    description: str
    required_skills: List[str]
    source_provider: str
    source_slug: str
    external_id: str
    apply_url: str
    posted_at: Optional[datetime]

    @property
    def content_hash(self) -> str:
        key = f"{self.source_provider}:{self.source_slug}:{self.external_id}".lower()
        return hashlib.sha256(key.encode("utf-8")).hexdigest()


def _build_skills(title: str, description: str, extra_tags: Sequence[str] = ()) -> List[str]:
    extracted = extract_skills(f"{title}\n{description}")
    normalized_tags = [t.strip().lower() for t in extra_tags if isinstance(t, str) and 1 < len(t.strip()) <= 32]
    merged = list(dict.fromkeys([*extracted, *normalized_tags]))
    return merged[:15]


async def _fetch_greenhouse_board(
    client: httpx.AsyncClient, board: SourceBoard, limit: int
) -> List[NormalizedJob]:
    url = f"https://boards-api.greenhouse.io/v1/boards/{board.slug}/jobs?content=true"
    resp = await client.get(url, timeout=20.0)
    resp.raise_for_status()
    raw_jobs = resp.json().get("jobs", [])

    # Prefer engineering/data/AI roles first while keeping a diverse sample.
    tech_keywords = ("engineer", "developer", "ml", "ai", "data", "security", "platform", "product")
    prioritized = sorted(
        raw_jobs,
        key=lambda j: 0 if any(k in (j.get("title") or "").lower() for k in tech_keywords) else 1,
    )[:limit]

    results: List[NormalizedJob] = []
    for item in prioritized:
        title = (item.get("title") or "").strip()
        desc = clean_html(item.get("content"))
        if not title or not desc:
            continue
        loc_obj = item.get("location") or {}
        location = (loc_obj.get("name") if isinstance(loc_obj, dict) else None) or "Unspecified"
        depts = item.get("departments") or []
        dept = depts[0].get("name") if depts and isinstance(depts[0], dict) else None
        is_remote = "remote" in location.lower()
        results.append(
            NormalizedJob(
                title=title,
                company_name=item.get("company_name") or board.company_name,
                location=location,
                is_remote=is_remote,
                employment_type="Full-time",
                department=dept,
                salary_text=None,
                description=desc[:6000],
                required_skills=_build_skills(title, desc),
                source_provider="greenhouse",
                source_slug=board.slug,
                external_id=str(item.get("id")),
                apply_url=item.get("absolute_url") or "",
                posted_at=_parse_datetime(item.get("updated_at") or item.get("first_published")),
            )
        )
    return results


async def _fetch_ashby_board(
    client: httpx.AsyncClient, board: SourceBoard, limit: int
) -> List[NormalizedJob]:
    url = f"https://api.ashbyhq.com/posting-api/job-board/{board.slug}?includeCompensation=true"
    resp = await client.get(url, timeout=20.0)
    resp.raise_for_status()
    raw_jobs = [j for j in resp.json().get("jobs", []) if j.get("isListed", True)]

    results: List[NormalizedJob] = []
    for item in raw_jobs[:limit]:
        title = (item.get("title") or "").strip()
        desc = (item.get("descriptionPlain") or "").strip() or clean_html(item.get("descriptionHtml"))
        if not title or not desc:
            continue
        location = (item.get("location") or "Unspecified").strip()
        comp = item.get("compensation") or {}
        salary_text = comp.get("compensationTierSummary") if isinstance(comp, dict) else None
        results.append(
            NormalizedJob(
                title=title,
                company_name=board.company_name,
                location=location,
                is_remote=bool(item.get("isRemote")) or "remote" in location.lower(),
                employment_type=item.get("employmentType") or "Full-time",
                department=item.get("department") or item.get("team"),
                salary_text=salary_text,
                description=desc[:6000],
                required_skills=_build_skills(title, desc),
                source_provider="ashby",
                source_slug=board.slug,
                external_id=str(item.get("id")),
                apply_url=item.get("jobUrl") or item.get("applyUrl") or "",
                posted_at=_parse_datetime(item.get("publishedAt")),
            )
        )
    return results


async def _fetch_lever_board(
    client: httpx.AsyncClient, board: SourceBoard, limit: int
) -> List[NormalizedJob]:
    url = f"https://api.lever.co/v0/postings/{board.slug}?mode=json"
    resp = await client.get(url, timeout=20.0)
    resp.raise_for_status()
    raw_jobs = resp.json()
    if not isinstance(raw_jobs, list):
        return []

    results: List[NormalizedJob] = []
    for item in raw_jobs[:limit]:
        title = (item.get("text") or "").strip()
        desc = (item.get("descriptionPlain") or "").strip() or clean_html(item.get("description"))
        lists_text = "\n".join(
            f"{sec.get('text', '')}: {clean_html(sec.get('content', ''))}"
            for sec in (item.get("lists") or [])
            if isinstance(sec, dict)
        )
        full_desc = f"{desc}\n\n{lists_text}".strip() if lists_text else desc
        if not title or not full_desc:
            continue

        cats = item.get("categories") or {}
        location = cats.get("location") or "Unspecified"
        workplace = (item.get("workplaceType") or "").lower()
        results.append(
            NormalizedJob(
                title=title,
                company_name=board.company_name,
                location=location,
                is_remote=workplace == "remote" or "remote" in location.lower(),
                employment_type=cats.get("commitment") or "Full-time",
                department=cats.get("department") or cats.get("team"),
                salary_text=None,
                description=full_desc[:6000],
                required_skills=_build_skills(title, full_desc),
                source_provider="lever",
                source_slug=board.slug,
                external_id=str(item.get("id")),
                apply_url=item.get("hostedUrl") or item.get("applyUrl") or "",
                posted_at=_parse_datetime(item.get("createdAt")),
            )
        )
    return results


async def _fetch_remotive(client: httpx.AsyncClient, limit: int) -> List[NormalizedJob]:
    url = f"https://remotive.com/api/remote-jobs?category=software-dev&limit={limit}"
    resp = await client.get(url, timeout=20.0)
    resp.raise_for_status()
    raw_jobs = resp.json().get("jobs", [])

    results: List[NormalizedJob] = []
    for item in raw_jobs[:limit]:
        title = (item.get("title") or "").strip()
        desc = clean_html(item.get("description"))
        if not title or not desc:
            continue
        results.append(
            NormalizedJob(
                title=title,
                company_name=(item.get("company_name") or "Remote Startup").strip(),
                location=(item.get("candidate_required_location") or "Remote").strip(),
                is_remote=True,
                employment_type=item.get("job_type") or "Full-time",
                department=item.get("category"),
                salary_text=(item.get("salary") or "").strip() or None,
                description=desc[:6000],
                required_skills=_build_skills(title, desc, item.get("tags") or []),
                source_provider="remotive",
                source_slug="software-dev",
                external_id=str(item.get("id")),
                apply_url=item.get("url") or "",
                posted_at=_parse_datetime(item.get("publication_date")),
            )
        )
    return results


async def _fetch_arbeitnow(client: httpx.AsyncClient, limit: int) -> List[NormalizedJob]:
    url = "https://www.arbeitnow.com/api/job-board-api"
    resp = await client.get(url, timeout=20.0)
    resp.raise_for_status()
    raw_jobs = resp.json().get("data", [])

    results: List[NormalizedJob] = []
    for item in raw_jobs[:limit]:
        title = (item.get("title") or "").strip()
        desc = clean_html(item.get("description"))
        if not title or not desc:
            continue
        job_types = item.get("job_types") or []
        results.append(
            NormalizedJob(
                title=title,
                company_name=(item.get("company_name") or "Tech Company").strip(),
                location=(item.get("location") or "Remote").strip(),
                is_remote=bool(item.get("remote")),
                employment_type=job_types[0] if job_types else "Full-time",
                department=None,
                salary_text=None,
                description=desc[:6000],
                required_skills=_build_skills(title, desc, item.get("tags") or []),
                source_provider="arbeitnow",
                source_slug="job-board-api",
                external_id=str(item.get("slug")),
                apply_url=item.get("url") or "",
                posted_at=_parse_datetime(item.get("created_at")),
            )
        )
    return results


async def fetch_external_jobs(
    providers: Optional[Sequence[str]] = None,
    limit_per_source: int = 8,
) -> tuple[List[NormalizedJob], List[str]]:
    """Fetch and normalize real job postings concurrently across ATS and startup job APIs."""
    selected = set(p.lower() for p in (providers or SUPPORTED_PROVIDERS))
    per_board_limit = max(1, min(limit_per_source, 25))

    headers = {"User-Agent": "IntelliResume-JobAggregator/1.0 (+https://github.com/intelliresume)"}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        tasks = []
        task_labels: List[str] = []

        for board in DEFAULT_ATS_BOARDS:
            if board.provider not in selected:
                continue
            task_labels.append(f"{board.provider}:{board.slug}")
            if board.provider == "greenhouse":
                tasks.append(_fetch_greenhouse_board(client, board, per_board_limit))
            elif board.provider == "ashby":
                tasks.append(_fetch_ashby_board(client, board, per_board_limit))
            elif board.provider == "lever":
                tasks.append(_fetch_lever_board(client, board, per_board_limit))

        if "remotive" in selected:
            task_labels.append("remotive:software-dev")
            tasks.append(_fetch_remotive(client, per_board_limit))

        if "arbeitnow" in selected:
            task_labels.append("arbeitnow:job-board-api")
            tasks.append(_fetch_arbeitnow(client, per_board_limit))

        responses = await asyncio.gather(*tasks, return_exceptions=True)

    jobs: List[NormalizedJob] = []
    errors: List[str] = []
    for label, res in zip(task_labels, responses):
        if isinstance(res, Exception):
            errors.append(f"{label}: {str(res)}")
        else:
            jobs.extend(res)

    return jobs, errors


def _index_jobs_in_qdrant(db_jobs: Sequence[Job]) -> int:
    if not db_jobs or not qdrant_db.client:
        return 0
    model = get_model()
    texts = [
        f"{job.title} at {job.company_name or 'Company'} ({job.location or 'Remote'})\n"
        f"Skills: {job.required_skills or '[]'}\n"
        f"{job.description[:1500]}"
        for job in db_jobs
    ]
    vectors = model.encode(texts)
    items = [
        (
            str(job.id),
            text,
            vec,
            "job",
            {
                "title": job.title,
                "company_name": job.company_name or "",
                "source_provider": job.source_provider or "recruiter",
                "apply_url": job.apply_url or "",
            },
        )
        for job, text, vec in zip(db_jobs, texts, vectors)
    ]
    return qdrant_db.upsert_embeddings_batch(items)


async def sync_jobs_to_db(
    db: Session,
    providers: Optional[Sequence[str]] = None,
    limit_per_source: int = 8,
    index_vectors: bool = True,
) -> Dict[str, Any]:
    """Ingest normalized internet jobs into NeonDB and index them in Qdrant."""
    normalized_jobs, errors = await fetch_external_jobs(
        providers=providers,
        limit_per_source=limit_per_source,
    )

    inserted = 0
    updated = 0
    touched_jobs: List[Job] = []
    source_counts: Dict[str, int] = {}

    # Deduplicate within the same fetch batch by content_hash
    seen_hashes = set()
    unique_jobs: List[NormalizedJob] = []
    for item in normalized_jobs:
        h = item.content_hash
        if h not in seen_hashes:
            seen_hashes.add(h)
            unique_jobs.append(item)

    existing_map: Dict[str, Job] = {}
    if unique_jobs:
        hashes = [j.content_hash for j in unique_jobs]
        existing_rows = db.query(Job).filter(Job.content_hash.in_(hashes)).all()
        existing_map = {row.content_hash: row for row in existing_rows if row.content_hash}

    for item in unique_jobs:
        source_counts[item.source_provider] = source_counts.get(item.source_provider, 0) + 1
        skills_json = json.dumps(item.required_skills)
        existing = existing_map.get(item.content_hash)

        if existing:
            existing.title = item.title
            existing.company_name = item.company_name
            existing.location = item.location
            existing.is_remote = item.is_remote
            existing.employment_type = item.employment_type
            existing.department = item.department
            existing.salary_text = item.salary_text
            existing.description = item.description
            existing.required_skills = skills_json
            existing.apply_url = item.apply_url
            existing.posted_at = item.posted_at
            existing.is_active = True
            updated += 1
            touched_jobs.append(existing)
        else:
            new_job = Job(
                recruiter_id=None,
                title=item.title,
                company_name=item.company_name,
                location=item.location,
                is_remote=item.is_remote,
                employment_type=item.employment_type,
                department=item.department,
                salary_text=item.salary_text,
                description=item.description,
                required_skills=skills_json,
                source_provider=item.source_provider,
                source_slug=item.source_slug,
                external_id=item.external_id,
                apply_url=item.apply_url,
                content_hash=item.content_hash,
                is_active=True,
                posted_at=item.posted_at,
            )
            db.add(new_job)
            inserted += 1
            touched_jobs.append(new_job)

    db.commit()
    for job in touched_jobs:
        db.refresh(job)

    indexed = 0
    if index_vectors and touched_jobs:
        try:
            indexed = _index_jobs_in_qdrant(touched_jobs)
        except Exception as exc:
            errors.append(f"qdrant_index: {str(exc)}")

    return {
        "fetched": len(unique_jobs),
        "inserted": inserted,
        "updated": updated,
        "indexed": indexed,
        "sources": source_counts,
        "errors": errors,
    }
