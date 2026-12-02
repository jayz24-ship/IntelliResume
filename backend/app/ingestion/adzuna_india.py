import asyncio
import logging
import os
import time
from typing import List, Optional, Sequence, Tuple

import httpx

from app.config.settings import settings
from app.ingestion.connectors import IngestedJob, _make_ingested_job, clean_html_bs4, parse_datetime_safe
from app.ingestion.deduplicator import deduplicate_jobs
from app.ingestion.location_normalizer import normalize_location

logger = logging.getLogger(__name__)

ADZUNA_INDIA_BASE_URL = "https://api.adzuna.com/v1/api/jobs/in/search"

TARGET_CITIES: List[str] = [
    "Bengaluru",
    "Pune",
    "Hyderabad",
    "Mumbai",
    "Delhi NCR",
    "Chennai",
    "India",
]

TARGET_KEYWORDS: List[str] = [
    "software engineer",
    "backend developer",
    "frontend developer",
    "full stack developer",
    "python developer",
    "java developer",
    "react developer",
    "node.js developer",
    "data scientist",
    "machine learning engineer",
    "AI engineer",
    "devops engineer",
    "cloud engineer",
    "data engineer",
    "software intern",
    "graduate engineer trainee",
]

DEFAULT_RESULTS_PER_PAGE = 50
DEFAULT_MAX_PAGES = 5
DEFAULT_SLICES_PER_RUN = 16
REDIS_CURSOR_KEY = "adzuna_in:slice_cursor"


def build_query_slices(
    keywords: Sequence[str] = TARGET_KEYWORDS,
    cities: Sequence[str] = TARGET_CITIES,
) -> List[Tuple[str, str]]:
    """Build all (keyword, city) query pairs across target keywords and Indian hubs."""
    return [(kw, city) for kw in keywords for city in cities]


def select_run_slices(
    all_slices: Sequence[Tuple[str, str]],
    slices_per_run: int = DEFAULT_SLICES_PER_RUN,
    slot_index: Optional[int] = None,
) -> List[Tuple[str, str]]:
    """
    Partition query slices across 6-hour runs so a single sync never exhausts daily free-tier limits.
    Uses Redis cursor when available, falling back to deterministic 6-hour time-slot partitioning.
    """
    total = len(all_slices)
    if total == 0 or slices_per_run <= 0 or slices_per_run >= total:
        return list(all_slices)

    start_idx: Optional[int] = None
    if slot_index is not None:
        start_idx = (slot_index * slices_per_run) % total
    else:
        start_idx = _next_redis_cursor(total, slices_per_run)
        if start_idx is None:
            six_hour_slot = int(time.time() // (6 * 3600))
            start_idx = (six_hour_slot * slices_per_run) % total

    return [all_slices[(start_idx + offset) % total] for offset in range(slices_per_run)]


def _next_redis_cursor(total_slices: int, step: int) -> Optional[int]:
    """Read and advance the rotating Adzuna slice cursor in Redis if reachable."""
    redis_url = getattr(settings, "REDIS_URL", None) or os.getenv("REDIS_URL")
    if not redis_url:
        return None
    try:
        import redis

        client = redis.from_url(redis_url, socket_connect_timeout=0.5, socket_timeout=0.5)
        prev = client.get(REDIS_CURSOR_KEY)
        current = int(prev) % total_slices if prev is not None else 0
        nxt = (current + step) % total_slices
        client.set(REDIS_CURSOR_KEY, str(nxt))
        return current
    except Exception:
        return None


def _format_inr_salary(sal_min: Optional[float], sal_max: Optional[float]) -> Optional[str]:
    if not sal_min and not sal_max:
        return None
    if sal_min and sal_max:
        return f"₹{int(sal_min):,} - ₹{int(sal_max):,} / yr"
    val = sal_min or sal_max
    return f"₹{int(val):,} / yr"


def _ensure_india_location(raw_location: str, fallback_city: str) -> str:
    """Guarantee Adzuna India jobs normalize with is_india_job=True."""
    candidate = (raw_location or "").strip() or fallback_city or "India"
    norm = normalize_location(candidate, source="adzuna_in")
    if norm.is_india_job:
        return candidate
    if fallback_city and fallback_city != "India":
        return f"{candidate}, {fallback_city}, India"
    return f"{candidate}, India"


async def fetch_adzuna_india_jobs(
    results_per_query: int = DEFAULT_RESULTS_PER_PAGE,
    pages: int = DEFAULT_MAX_PAGES,
    slices_per_run: int = DEFAULT_SLICES_PER_RUN,
    request_delay_sec: Optional[float] = None,
    slot_index: Optional[int] = None,
) -> tuple[List[IngestedJob], List[str]]:
    """Fetch Indian tech/AI jobs from Adzuna India API with pagination, quota spreading, and 429 protection."""
    app_id = (settings.ADZUNA_APP_ID or os.getenv("ADZUNA_APP_ID") or "").strip()
    app_key = (settings.ADZUNA_APP_KEY or os.getenv("ADZUNA_APP_KEY") or "").strip()
    if not app_id or not app_key:
        logger.info("Adzuna India connector skipped: ADZUNA_APP_ID and ADZUNA_APP_KEY are not configured.")
        return [], []

    delay = (
        float(request_delay_sec)
        if request_delay_sec is not None
        else float(getattr(settings, "ADZUNA_REQUEST_DELAY_SEC", 1.2))
    )
    all_slices = build_query_slices()
    active_slices = select_run_slices(all_slices, slices_per_run=slices_per_run, slot_index=slot_index)

    jobs: List[IngestedJob] = []
    errors: List[str] = []
    rate_limited = False
    request_count = 0

    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
        for what, where in active_slices:
            if rate_limited:
                break

            for page in range(1, pages + 1):
                if request_count > 0 and delay > 0:
                    await asyncio.sleep(delay)

                url = f"{ADZUNA_INDIA_BASE_URL}/{page}"
                params = {
                    "app_id": app_id,
                    "app_key": app_key,
                    "results_per_page": results_per_query,
                    "what": what,
                    "where": where,
                }
                label = f"adzuna_in:{what}:{where}:p{page}"
                request_count += 1

                try:
                    resp = await client.get(url, params=params)
                except Exception as exc:
                    errors.append(f"{label}: {exc}")
                    break

                if resp.status_code == 429:
                    logger.warning("Adzuna India API returned 429 Too Many Requests at %s; stopping run early.", label)
                    errors.append(f"{label}: 429 Too Many Requests (stopped early)")
                    rate_limited = True
                    break

                try:
                    resp.raise_for_status()
                    payload = resp.json()
                except Exception as exc:
                    errors.append(f"{label}: {exc}")
                    break

                results = payload.get("results", []) or []
                if not results:
                    break

                for item in results:
                    title = (item.get("title") or "").strip()
                    desc_raw = item.get("description") or ""
                    desc_clean = clean_html_bs4(desc_raw)
                    if not title or not desc_clean:
                        continue
                    company = (item.get("company") or {}).get("display_name") or "Company"
                    raw_loc = (item.get("location") or {}).get("display_name") or where or "India"
                    india_loc = _ensure_india_location(raw_loc, where)
                    cat = (item.get("category") or {}).get("label")
                    jobs.append(
                        _make_ingested_job(
                            external_id=f"adzuna_in_{item.get('id')}",
                            source="adzuna_in",
                            company_name=company,
                            title=title,
                            raw_location=india_loc,
                            description_raw=desc_raw,
                            description_clean=desc_clean,
                            apply_url=item.get("redirect_url") or "",
                            department=cat,
                            salary_range=_format_inr_salary(item.get("salary_min"), item.get("salary_max")),
                            posted_at=parse_datetime_safe(item.get("created")),
                        )
                    )

                if len(results) < results_per_query:
                    break

    deduped = deduplicate_jobs(jobs)
    logger.info(
        "Adzuna India sync finished: %d slices, %d requests, %d raw jobs, %d deduplicated jobs.",
        len(active_slices),
        request_count,
        len(jobs),
        len(deduped),
    )
    return deduped, errors
