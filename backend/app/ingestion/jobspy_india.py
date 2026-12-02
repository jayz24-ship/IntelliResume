import os
import time
from typing import List

from app.config.settings import settings
from app.ingestion.connectors import IngestedJob, _make_ingested_job, clean_html_bs4, parse_datetime_safe


def fetch_jobspy_india_jobs(
    locations: tuple[str, ...] = ("India", "Bengaluru", "Pune"),
    results_wanted: int = 25,
) -> tuple[List[IngestedJob], List[str]]:
    """
    Optional JobSpy India connector gated by ENABLE_JOBSPY_INDIA=true.
    Rate-limited and exception-isolated so anti-bot blocks never fail the Celery sync.
    """
    enabled = settings.ENABLE_JOBSPY_INDIA or (
        os.getenv("ENABLE_JOBSPY_INDIA", "false").lower() == "true"
    )
    if not enabled:
        return [], []

    try:
        from jobspy import scrape_jobs  # type: ignore
    except ImportError:
        return [], ["jobspy_in: python-jobspy package is not installed; skipping."]

    jobs: List[IngestedJob] = []
    errors: List[str] = []

    for loc in locations:
        try:
            df = scrape_jobs(
                site_name=["indeed", "linkedin", "naukri"],
                search_term="Software Engineer OR AI Engineer",
                location=loc,
                results_wanted=min(results_wanted, 25),
                hours_old=72,
                country_indeed="India",
            )
            for idx, row in df.iterrows():
                title = str(row.get("title") or "").strip()
                desc_raw = str(row.get("description") or "").strip()
                desc_clean = clean_html_bs4(desc_raw)
                if not title or not desc_clean:
                    continue
                company = str(row.get("company") or "Company").strip()
                raw_loc = str(row.get("location") or loc).strip()
                site = str(row.get("site") or "jobspy").lower()
                job_url = str(row.get("job_url") or "").strip()
                ext_key = str(row.get("id") or f"{site}_{idx}_{abs(hash(job_url or title))}")
                jobs.append(
                    _make_ingested_job(
                        external_id=f"jobspy_in_{site}_{ext_key}",
                        source="jobspy_in",
                        company_name=company,
                        title=title,
                        raw_location=raw_loc,
                        description_raw=desc_raw,
                        description_clean=desc_clean,
                        apply_url=job_url,
                        posted_at=parse_datetime_safe(row.get("date_posted")),
                        remote_hint=bool(row.get("is_remote")) if row.get("is_remote") is not None else None,
                    )
                )
            time.sleep(1.5)
        except Exception as exc:
            errors.append(f"jobspy_in:{loc}: {exc}")

    return jobs, errors
