import asyncio
import os
from typing import List, Optional

import httpx

from app.config.settings import settings
from app.ingestion.connectors import IngestedJob, clean_html_bs4, _make_ingested_job, parse_datetime_safe

INDIA_SEARCH_QUERIES = [
    ("software engineer", "Bengaluru"),
    ("python developer", "Pune"),
    ("machine learning engineer", "Hyderabad"),
    ("full stack developer", "Mumbai"),
    ("backend developer", "Delhi NCR"),
]


def _format_inr_salary(sal_min: Optional[float], sal_max: Optional[float]) -> Optional[str]:
    if not sal_min and not sal_max:
        return None
    if sal_min and sal_max:
        return f"₹{int(sal_min):,} - ₹{int(sal_max):,} / yr"
    val = sal_min or sal_max
    return f"₹{int(val):,} / yr"


async def fetch_adzuna_india_jobs(
    results_per_query: int = 15,
    pages: int = 1,
) -> tuple[List[IngestedJob], List[str]]:
    """Fetch Indian tech/AI jobs from Adzuna India API when credentials are configured."""
    app_id = settings.ADZUNA_APP_ID or os.getenv("ADZUNA_APP_ID")
    app_key = settings.ADZUNA_APP_KEY or os.getenv("ADZUNA_APP_KEY")
    if not app_id or not app_key:
        return [], []

    jobs: List[IngestedJob] = []
    errors: List[str] = []

    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
        tasks = []
        labels = []
        for what, where in INDIA_SEARCH_QUERIES:
            for page in range(1, pages + 1):
                url = f"https://api.adzuna.com/v1/api/jobs/in/search/{page}"
                params = {
                    "app_id": app_id,
                    "app_key": app_key,
                    "results_per_page": results_per_query,
                    "what": what,
                    "where": where,
                }
                labels.append(f"adzuna_in:{what}:{where}:p{page}")
                tasks.append(client.get(url, params=params))

        responses = await asyncio.gather(*tasks, return_exceptions=True)

    for label, resp in zip(labels, responses):
        if isinstance(resp, Exception):
            errors.append(f"{label}: {resp}")
            continue
        try:
            resp.raise_for_status()
            payload = resp.json()
            for item in payload.get("results", []):
                title = (item.get("title") or "").strip()
                desc_raw = item.get("description") or ""
                desc_clean = clean_html_bs4(desc_raw)
                if not title or not desc_clean:
                    continue
                company = (item.get("company") or {}).get("display_name") or "Company"
                loc_display = (item.get("location") or {}).get("display_name") or "India"
                cat = (item.get("category") or {}).get("label")
                jobs.append(
                    _make_ingested_job(
                        external_id=f"adzuna_in_{item.get('id')}",
                        source="adzuna_in",
                        company_name=company,
                        title=title,
                        raw_location=loc_display,
                        description_raw=desc_raw,
                        description_clean=desc_clean,
                        apply_url=item.get("redirect_url") or "",
                        department=cat,
                        salary_range=_format_inr_salary(item.get("salary_min"), item.get("salary_max")),
                        posted_at=parse_datetime_safe(item.get("created")),
                    )
                )
        except Exception as exc:
            errors.append(f"{label}: {exc}")

    return jobs, errors
