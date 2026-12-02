import asyncio
from typing import Any, Dict, List, Optional, Sequence

import httpx

from app.ingestion.config_companies import CompanySeed, get_company_seeds
from app.ingestion.connectors import (
    IngestedJob,
    _make_ingested_job,
    _prioritize_items,
    clean_html_bs4,
    parse_datetime_safe,
)
from app.ingestion.deduplicator import deduplicate_jobs

NormalizedJob = IngestedJob

SMARTRECRUITERS_API_BASE = "https://api.smartrecruiters.com/v1/companies"


def _format_sr_location(loc: Dict[str, Any]) -> str:
    parts = [
        str(loc.get("city") or "").strip(),
        str(loc.get("region") or "").strip(),
        str(loc.get("country") or "").strip(),
    ]
    joined = ", ".join(p for p in parts if p)
    if loc.get("remote"):
        return f"{joined} (Remote)" if joined else "Remote"
    return joined or "Unspecified"


def _extract_sr_description(detail_payload: Dict[str, Any]) -> str:
    sections = ((detail_payload.get("jobAd") or {}).get("sections") or {})
    ordered_keys = (
        "companyDescription",
        "jobDescription",
        "qualifications",
        "additionalInformation",
    )
    html_parts: List[str] = []
    for key in ordered_keys:
        sec = sections.get(key)
        if isinstance(sec, dict) and sec.get("text"):
            html_parts.append(str(sec["text"]))
    return "\n\n".join(html_parts)


async def fetch_smartrecruiters_company(
    client: httpx.AsyncClient,
    seed: CompanySeed,
    limit: int = 18,
) -> List[IngestedJob]:
    """Fetch paginated postings and jobAd details from SmartRecruiters public API."""
    postings: List[Dict[str, Any]] = []
    offset = 0
    page_limit = 100
    total_found: Optional[int] = None

    while True:
        url = f"{SMARTRECRUITERS_API_BASE}/{seed.slug}/postings"
        resp = await client.get(url, params={"limit": page_limit, "offset": offset}, timeout=15.0)
        resp.raise_for_status()
        payload = resp.json()
        content = payload.get("content", []) or []
        if total_found is None:
            total_found = int(payload.get("totalFound") or len(content))
        if not content:
            break
        postings.extend(content)
        offset += len(content)
        if offset >= total_found or offset >= 500:
            break

    selected = _prioritize_items(
        postings,
        get_loc=lambda j: _format_sr_location(j.get("location") or {}),
        get_title=lambda j: j.get("name") or "",
        limit=limit,
    )

    sem = asyncio.Semaphore(6)

    async def _fetch_detail(posting_id: str) -> Dict[str, Any]:
        async with sem:
            try:
                detail_url = f"{SMARTRECRUITERS_API_BASE}/{seed.slug}/postings/{posting_id}"
                r = await client.get(detail_url, timeout=12.0)
                if r.status_code == 200:
                    return r.json()
            except Exception:
                pass
            return {}

    details = await asyncio.gather(
        *(_fetch_detail(str(item.get("id"))) for item in selected if item.get("id"))
    )
    detail_by_id = {
        str(item.get("id")): detail
        for item, detail in zip([i for i in selected if i.get("id")], details)
    }

    jobs: List[IngestedJob] = []
    for item in selected:
        posting_id = str(item.get("id") or "").strip()
        title = (item.get("name") or "").strip()
        if not posting_id or not title:
            continue

        detail = detail_by_id.get(posting_id, {})
        desc_raw = _extract_sr_description(detail)
        desc_clean = clean_html_bs4(desc_raw)
        if not desc_clean:
            dept_name = ((item.get("department") or {}).get("label") or "").strip()
            exp_name = ((item.get("experienceLevel") or {}).get("label") or "").strip()
            desc_clean = f"{title} at {seed.company_name}" + (f" ({dept_name})" if dept_name else "") + (f" — {exp_name}" if exp_name else "")
            desc_raw = desc_clean

        loc = item.get("location") or {}
        raw_loc = _format_sr_location(loc)
        dept = (item.get("department") or {}).get("label")
        apply_url = f"https://jobs.smartrecruiters.com/{seed.slug}/{posting_id}"

        jobs.append(
            _make_ingested_job(
                external_id=f"smartrecruiters_{seed.slug}_{posting_id}",
                source="smartrecruiters",
                company_name=seed.company_name,
                title=title,
                raw_location=raw_loc,
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=apply_url,
                department=dept,
                posted_at=parse_datetime_safe(item.get("releasedDate")),
                remote_hint=bool(loc.get("remote")),
            )
        )

    return jobs


async def fetch_smartrecruiters_jobs(
    seeds: Optional[Sequence[CompanySeed]] = None,
    limit_per_board: int = 18,
) -> tuple[List[IngestedJob], List[str], set[str]]:
    """Fetch jobs from all configured SmartRecruiters boards concurrently."""
    target_seeds = [
        s for s in (seeds if seeds is not None else get_company_seeds()) if s.provider == "smartrecruiters"
    ]
    if not target_seeds:
        return [], [], set()

    headers = {"User-Agent": "IntelliResume-JobAggregator/2.0"}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        results = await asyncio.gather(
            *(fetch_smartrecruiters_company(client, s, limit=limit_per_board) for s in target_seeds),
            return_exceptions=True,
        )

    jobs: List[IngestedJob] = []
    errors: List[str] = []
    had_error = False
    for seed, res in zip(target_seeds, results):
        if isinstance(res, Exception):
            errors.append(f"smartrecruiters:{seed.slug}: {res}")
            had_error = True
        else:
            jobs.extend(res)

    clean_sources = {"smartrecruiters"} if not had_error and jobs else set()
    return deduplicate_jobs(jobs), errors, clean_sources
