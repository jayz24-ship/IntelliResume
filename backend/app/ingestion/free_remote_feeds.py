import html
from typing import Any, List, Optional

import httpx

from app.ingestion.connectors import IngestedJob, _make_ingested_job, clean_html_bs4, parse_datetime_safe
from app.ingestion.deduplicator import deduplicate_jobs

REMOTEOK_API_URL = "https://remoteok.com/api"
JOBICY_API_URL = "https://jobicy.com/api/v2/remote-jobs"
USER_AGENT = "IntelliResume-JobSync/1.0"


def _format_salary(sal_min: Any, sal_max: Any, currency: str = "$") -> Optional[str]:
    try:
        lo = int(float(sal_min)) if sal_min not in (None, "", 0, "0") else 0
        hi = int(float(sal_max)) if sal_max not in (None, "", 0, "0") else 0
    except (TypeError, ValueError):
        return None
    if lo > 0 and hi > 0:
        return f"{currency}{lo:,} - {currency}{hi:,} / yr"
    if lo > 0:
        return f"{currency}{lo:,} / yr"
    if hi > 0:
        return f"{currency}{hi:,} / yr"
    return None


async def fetch_remoteok_jobs(
    limit: int = 50,
) -> tuple[List[IngestedJob], List[str], set[str]]:
    """Fetch free remote jobs from RemoteOK public JSON API (skipping metadata element 0)."""
    headers = {"User-Agent": USER_AGENT}
    jobs: List[IngestedJob] = []
    errors: List[str] = []

    try:
        async with httpx.AsyncClient(headers=headers, timeout=20.0, follow_redirects=True) as client:
            resp = await client.get(REMOTEOK_API_URL)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        errors.append(f"remoteok: {exc}")
        return [], errors, set()

    if not isinstance(payload, list) or len(payload) <= 1:
        return [], errors, set()

    # Element 0 is RemoteOK's legal/metadata object
    for item in payload[1 : limit + 1]:
        if not isinstance(item, dict):
            continue
        title = html.unescape(str(item.get("position") or "")).strip()
        desc_raw = str(item.get("description") or "")
        desc_clean = clean_html_bs4(desc_raw)
        if not title or not desc_clean:
            continue

        job_id = str(item.get("id") or item.get("slug") or "").strip()
        if not job_id:
            continue

        company = html.unescape(str(item.get("company") or "Remote Company")).strip()
        raw_loc = str(item.get("location") or "").strip() or "Remote"
        tags = item.get("tags") if isinstance(item.get("tags"), list) else []
        apply_url = str(item.get("apply_url") or item.get("url") or "").strip()

        jobs.append(
            _make_ingested_job(
                external_id=f"remoteok_{job_id}",
                source="remoteok",
                company_name=company,
                title=title,
                raw_location=raw_loc,
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=apply_url,
                salary_range=_format_salary(item.get("salary_min"), item.get("salary_max")),
                posted_at=parse_datetime_safe(item.get("date") or item.get("epoch")),
                remote_hint=True,
                extra_tags=tags,
            )
        )

    deduped = deduplicate_jobs(jobs)
    clean = {"remoteok"} if deduped else set()
    return deduped, errors, clean


async def fetch_jobicy_jobs(
    limit: int = 50,
) -> tuple[List[IngestedJob], List[str], set[str]]:
    """Fetch free remote jobs from Jobicy public JSON API."""
    headers = {"User-Agent": USER_AGENT}
    jobs: List[IngestedJob] = []
    errors: List[str] = []

    try:
        async with httpx.AsyncClient(headers=headers, timeout=20.0, follow_redirects=True) as client:
            resp = await client.get(JOBICY_API_URL, params={"count": min(50, max(1, limit))})
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        errors.append(f"jobicy: {exc}")
        return [], errors, set()

    raw_jobs = payload.get("jobs", []) if isinstance(payload, dict) else []
    for item in raw_jobs[:limit]:
        if not isinstance(item, dict):
            continue
        title = html.unescape(str(item.get("jobTitle") or "")).strip()
        desc_raw = str(item.get("jobDescription") or item.get("jobExcerpt") or "")
        desc_clean = clean_html_bs4(desc_raw)
        if not title or not desc_clean:
            continue

        job_id = str(item.get("id") or "").strip()
        if not job_id:
            continue

        company = html.unescape(str(item.get("companyName") or "Remote Company")).strip()
        raw_loc = str(item.get("jobGeo") or "").strip() or "Remote"

        industries = item.get("jobIndustry") if isinstance(item.get("jobIndustry"), list) else (
            [str(item.get("jobIndustry"))] if item.get("jobIndustry") else []
        )
        job_types = item.get("jobType") if isinstance(item.get("jobType"), list) else (
            [str(item.get("jobType"))] if item.get("jobType") else []
        )
        department = html.unescape(", ".join(str(x) for x in industries if x)) or None
        currency = str(item.get("salaryCurrency") or "$").strip() or "$"
        if currency.upper() == "USD":
            currency = "$"

        jobs.append(
            _make_ingested_job(
                external_id=f"jobicy_{job_id}",
                source="jobicy",
                company_name=company,
                title=title,
                raw_location=raw_loc,
                description_raw=desc_raw,
                description_clean=desc_clean,
                apply_url=str(item.get("url") or "").strip(),
                department=department,
                salary_range=_format_salary(
                    item.get("annualSalaryMin"),
                    item.get("annualSalaryMax"),
                    currency=currency,
                ),
                posted_at=parse_datetime_safe(item.get("pubDate")),
                remote_hint=True,
                extra_tags=[*industries, *job_types],
            )
        )

    deduped = deduplicate_jobs(jobs)
    clean = {"jobicy"} if deduped else set()
    return deduped, errors, clean
