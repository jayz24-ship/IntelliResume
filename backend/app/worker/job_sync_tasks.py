import asyncio
import logging
from typing import Any, Dict, List, Optional, Sequence

from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.ingestion.adzuna_india import fetch_adzuna_india_jobs
from app.ingestion.connectors import IngestedJob, fetch_core_sources
from app.ingestion.deduplicator import upsert_and_expire_jobs
from app.ingestion.jobspy_india import fetch_jobspy_india_jobs
from app.ingestion.smartrecruiters import fetch_smartrecruiters_jobs
from app.ingestion.workable import fetch_workable_jobs
from app.models.models import JobListing
from app.services.matching_service import get_model
from app.tasks.celery_app import celery_app
from app.vector.qdrant_service import qdrant_db

logger = logging.getLogger(__name__)


def _index_job_listings_in_qdrant(rows: Sequence[JobListing]) -> int:
    if not rows or not qdrant_db.client:
        return 0

    model = get_model()
    texts = [
        f"{row.title} at {row.company_name} ({row.city or row.location}, {row.country})\n"
        f"Skills: {', '.join(row.required_skills or [])}\n"
        f"{row.description_clean[:1600]}"
        for row in rows
    ]
    vectors = model.encode(texts)

    batch = []
    for row, text, vec in zip(rows, texts, vectors):
        payload: Dict[str, Any] = {
            "job_id": str(row.id),
            "company_name": row.company_name,
            "title": row.title,
            "city": row.city or "",
            "country": row.country,
            "is_india_job": bool(row.is_india_job),
            "remote_type": row.remote_type,
            "source": row.source,
            "is_active": bool(row.is_active),
            "text": text,
        }
        batch.append((str(row.id), vec, payload))

    return qdrant_db.upsert_job_embeddings_batch(batch)


async def run_sync_pipeline(
    db: Session,
    source_filter: Optional[str] = None,
    limit_per_board: int = 18,
    index_vectors: bool = True,
) -> Dict[str, Any]:
    """Run all enabled job connectors concurrently, deduplicate/upsert, expire, and index in Qdrant."""
    normalized_filter = source_filter.strip().lower() if source_filter else None
    core_providers = ("greenhouse", "lever", "ashby", "remotive", "arbeitnow")

    all_jobs: List[IngestedJob] = []
    errors: List[str] = []
    cleanly_synced_sources: set[str] = set()

    selected_core = (
        [normalized_filter]
        if normalized_filter in core_providers
        else ([] if normalized_filter else list(core_providers))
    )

    tasks = []
    if selected_core:
        tasks.append(("core", fetch_core_sources(providers=selected_core, limit_per_board=limit_per_board)))
    if normalized_filter in (None, "smartrecruiters"):
        tasks.append(("smartrecruiters", fetch_smartrecruiters_jobs(limit_per_board=limit_per_board)))
    if normalized_filter in (None, "workable"):
        tasks.append(("workable", fetch_workable_jobs(limit_per_board=limit_per_board)))
    if normalized_filter in (None, "adzuna_in"):
        tasks.append(("adzuna_in", fetch_adzuna_india_jobs()))

    if tasks:
        gathered = await asyncio.gather(*(t[1] for t in tasks), return_exceptions=True)
        for (name, _), res in zip(tasks, gathered):
            if isinstance(res, Exception):
                errors.append(f"{name}: {res}")
                continue
            if name in ("core", "smartrecruiters", "workable"):
                sub_jobs, sub_errs, sub_clean = res
                all_jobs.extend(sub_jobs)
                errors.extend(sub_errs)
                cleanly_synced_sources.update(sub_clean)
            elif name == "adzuna_in":
                adz_jobs, adz_errs = res
                all_jobs.extend(adz_jobs)
                errors.extend(adz_errs)

    if normalized_filter in (None, "jobspy_in"):
        js_jobs, js_errs = await asyncio.to_thread(fetch_jobspy_india_jobs)
        all_jobs.extend(js_jobs)
        errors.extend(js_errs)

    touched_rows, expired_ids, metrics = upsert_and_expire_jobs(
        db=db,
        jobs=all_jobs,
        synced_sources=cleanly_synced_sources,
    )

    indexed = 0
    if index_vectors and touched_rows:
        try:
            indexed = await asyncio.to_thread(_index_job_listings_in_qdrant, touched_rows)
        except Exception as exc:
            errors.append(f"qdrant_index: {exc}")

    if expired_ids:
        try:
            await asyncio.to_thread(qdrant_db.update_job_active_flags, expired_ids, False)
        except Exception as exc:
            errors.append(f"qdrant_expire: {exc}")

    for src, m in metrics.items():
        logger.info(
            "job_sync_metrics source=%s fetched=%d india_jobs_count=%d inserted=%d updated=%d expired=%d",
            src,
            m["fetched"],
            m["india_jobs_count"],
            m["inserted"],
            m["updated"],
            m["expired"],
        )

    total_fetched = sum(m["fetched"] for m in metrics.values())
    total_india = sum(m["india_jobs_count"] for m in metrics.values())
    total_inserted = sum(m["inserted"] for m in metrics.values())
    total_updated = sum(m["updated"] for m in metrics.values())
    total_expired = sum(m["expired"] for m in metrics.values())

    return {
        "fetched": total_fetched,
        "india_jobs_count": total_india,
        "inserted": total_inserted,
        "updated": total_updated,
        "expired": total_expired,
        "indexed": indexed,
        "metrics": metrics,
        "errors": errors,
    }


@celery_app.task(bind=True, name="app.worker.job_sync_tasks.sync_all_job_sources")
def sync_all_job_sources(self, source_filter: Optional[str] = None) -> Dict[str, Any]:
    """Scheduled Celery task that syncs all job boards and updates Qdrant `job_embeddings`."""
    db = SessionLocal()
    try:
        return asyncio.run(run_sync_pipeline(db=db, source_filter=source_filter))
    finally:
        db.close()
