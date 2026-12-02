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

WORKABLE_WIDGET_BASE = "https://apply.workable.com/api/v1/widget/accounts"


def _format_workable_location(item: Dict[str, Any]) -> str:
    parts = [
        str(item.get("city") or "").strip(),
        str(item.get("state") or "").strip(),
        str(item.get("country") or "").strip(),
    ]
    joined = ", ".join(p for p in parts if p)
    if item.get("telecommuting"):
        return f"{joined} (Remote)" if joined else "Remote"
    return joined or "Unspecified"


async def fetch_workable_company(
    client: httpx.AsyncClient,
    seed: CompanySeed,
    limit: int = 18,
) -> List[IngestedJob]:
    """Fetch public job board postings from Workable widget API."""
    url = f"{WORKABLE_WIDGET_BASE}/{seed.slug}"
    resp = await client.get(url, timeout=15.0)
    resp.raise_for_status()
    payload = resp.json()
    raw_jobs = payload.get("jobs", []) or []
    company_display = (payload.get("name") or seed.company_name).strip()

    selected = _prioritize_items(
        raw_jobs,
        get_loc=_format_workable_location,
        get_title=lambda j: j.get("title") or "",
        limit=limit,
    )

    jobs: List[IngestedJob] = []
    for item in selected:
        shortcode = str(item.get("shortcode") or "").strip()
        title = (item.get("title") or "").strip()
        if not shortcode or not title:
            continue

        raw_loc = _format_workable_location(item)
        dept = (item.get("department") or "").strip() or None
        desc_raw = str(item.get("description") or "")
        desc_clean = clean_html_bs4(desc_raw)
        if not desc_clean:
            emp_type = str(item.get("employment_type") or "").strip()
            parts = [f"{title} at {company_display}"]
            if dept:
                parts.append(f"Department: {dept}")
            if emp_type:
                parts.append(f"Type: {emp_type}")
            parts.append(f"Location: {raw_loc}")
            desc_clean = " | ".join(parts)
            desc_raw = desc_clean

        apply_url = str(item.get("url") or item.get("shortlink") or f"https://apply.workable.com/{seed.slug}/j/{shortcode}/")

        jobs.append(
            _make_ingested_job(
                external_id=f"workable_{seed.slug}_{shortcode}",
                source="workable",
                company_name=company_display,
                title=title,
                raw_location=raw_loc,
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=apply_url,
                department=dept,
                posted_at=parse_datetime_safe(item.get("published_on")),
                remote_hint=bool(item.get("telecommuting")),
            )
        )

    return jobs


async def fetch_workable_jobs(
    seeds: Optional[Sequence[CompanySeed]] = None,
    limit_per_board: int = 18,
) -> tuple[List[IngestedJob], List[str], set[str]]:
    """Fetch jobs from all configured Workable boards concurrently."""
    target_seeds = [
        s for s in (seeds if seeds is not None else get_company_seeds()) if s.provider == "workable"
    ]
    if not target_seeds:
        return [], [], set()

    headers = {"User-Agent": "IntelliResume-JobAggregator/2.0"}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        results = await asyncio.gather(
            *(fetch_workable_company(client, s, limit=limit_per_board) for s in target_seeds),
            return_exceptions=True,
        )

    jobs: List[IngestedJob] = []
    errors: List[str] = []
    had_error = False
    for seed, res in zip(target_seeds, results):
        if isinstance(res, Exception):
            errors.append(f"workable:{seed.slug}: {res}")
            had_error = True
        else:
            jobs.extend(res)

    clean_sources = {"workable"} if not had_error and jobs else set()
    return deduplicate_jobs(jobs), errors, clean_sources
