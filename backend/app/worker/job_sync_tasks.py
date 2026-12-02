import asyncio
from datetime import datetime, timezone
import json
import logging
import os
import time
from typing import Any, Dict, List, Optional, Sequence

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config.settings import settings
from app.database.connection import SessionLocal
from app.ingestion.adzuna_india import fetch_adzuna_india_jobs
from app.ingestion.connectors import IngestedJob, fetch_core_sources
from app.ingestion.deduplicator import upsert_and_expire_jobs
from app.ingestion.free_remote_feeds import fetch_jobicy_jobs, fetch_remoteok_jobs
from app.ingestion.jobspy_india import fetch_jobspy_india_jobs
from app.ingestion.smartrecruiters import fetch_smartrecruiters_jobs
from app.ingestion.workable import fetch_workable_jobs
from app.models.models import JobListing
from app.services.matching_service import get_model
from app.tasks.celery_app import celery_app
from app.vector.qdrant_service import qdrant_db

logger = logging.getLogger(__name__)

REDIS_TELEMETRY_KEY = "intelliresume:sync_telemetry"
_MEMORY_TELEMETRY: Dict[str, Dict[str, Any]] = {}


def _ensure_telemetry_table(db: Session) -> None:
    db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS job_sync_telemetry (
                source VARCHAR(64) PRIMARY KEY,
                fetched INTEGER NOT NULL DEFAULT 0,
                inserted INTEGER NOT NULL DEFAULT 0,
                updated INTEGER NOT NULL DEFAULT 0,
                expired INTEGER NOT NULL DEFAULT 0,
                india_count INTEGER NOT NULL DEFAULT 0,
                errors_json TEXT NOT NULL DEFAULT '[]',
                duration_ms INTEGER NOT NULL DEFAULT 0,
                last_synced_at VARCHAR(64) NOT NULL
            )
            """
        )
    )


def save_sync_telemetry(db: Optional[Session], telemetry: Dict[str, Dict[str, Any]]) -> None:
    """Persist per-source sync telemetry to memory, Redis (if available), and PostgreSQL."""
    if not telemetry:
        return

    _MEMORY_TELEMETRY.update(telemetry)

    redis_url = getattr(settings, "REDIS_URL", None) or os.getenv("REDIS_URL")
    if redis_url:
        try:
            import redis

            rclient = redis.from_url(redis_url, socket_connect_timeout=0.5, socket_timeout=0.5)
            existing_raw = rclient.get(REDIS_TELEMETRY_KEY)
            merged = json.loads(existing_raw) if existing_raw else {}
            merged.update(telemetry)
            rclient.set(REDIS_TELEMETRY_KEY, json.dumps(merged))
        except Exception:
            pass

    if db is not None:
        try:
            _ensure_telemetry_table(db)
            for src, entry in telemetry.items():
                db.execute(
                    text("DELETE FROM job_sync_telemetry WHERE source = :source"),
                    {"source": src},
                )
                db.execute(
                    text(
                        """
                        INSERT INTO job_sync_telemetry
                        (source, fetched, inserted, updated, expired, india_count, errors_json, duration_ms, last_synced_at)
                        VALUES (:source, :fetched, :inserted, :updated, :expired, :india_count, :errors_json, :duration_ms, :last_synced_at)
                        """
                    ),
                    {
                        "source": src,
                        "fetched": int(entry.get("fetched", 0)),
                        "inserted": int(entry.get("inserted", 0)),
                        "updated": int(entry.get("updated", 0)),
                        "expired": int(entry.get("expired", 0)),
                        "india_count": int(entry.get("india_count", 0)),
                        "errors_json": json.dumps(entry.get("errors", [])),
                        "duration_ms": int(entry.get("duration_ms", 0)),
                        "last_synced_at": str(entry.get("last_synced_at", "")),
                    },
                )
            db.commit()
        except Exception:
            db.rollback()


def load_sync_telemetry(db: Optional[Session]) -> Dict[str, Dict[str, Any]]:
    """Load per-source sync telemetry from PostgreSQL, Redis, or in-memory cache."""
    if db is not None:
        try:
            _ensure_telemetry_table(db)
            rows = db.execute(
                text(
                    """
                    SELECT source, fetched, inserted, updated, expired, india_count, errors_json, duration_ms, last_synced_at
                    FROM job_sync_telemetry
                    """
                )
            ).fetchall()
            if rows:
                out: Dict[str, Dict[str, Any]] = {}
                for row in rows:
                    out[row[0]] = {
                        "fetched": row[1],
                        "inserted": row[2],
                        "updated": row[3],
                        "expired": row[4],
                        "india_count": row[5],
                        "errors": json.loads(row[6] or "[]"),
                        "duration_ms": row[7],
                        "last_synced_at": row[8],
                    }
                return out
        except Exception:
            pass

    redis_url = getattr(settings, "REDIS_URL", None) or os.getenv("REDIS_URL")
    if redis_url:
        try:
            import redis

            rclient = redis.from_url(redis_url, socket_connect_timeout=0.5, socket_timeout=0.5)
            raw = rclient.get(REDIS_TELEMETRY_KEY)
            if raw:
                return json.loads(raw)
        except Exception:
            pass

    return dict(_MEMORY_TELEMETRY)


def _index_job_listings_in_qdrant(rows: Sequence[JobListing], batch_size: int = 64) -> int:
    if not rows or not qdrant_db.client:
        return 0

    model = get_model()
    total_indexed = 0
    for start in range(0, len(rows), batch_size):
        chunk = rows[start : start + batch_size]
        texts = [
            f"{row.title} at {row.company_name} ({row.city or row.location}, {row.country})\n"
            f"Skills: {', '.join(row.required_skills or [])}\n"
            f"{row.description_clean[:1600]}"
            for row in chunk
        ]
        vectors = model.encode(texts)

        batch = []
        for row, text_val, vec in zip(chunk, texts, vectors):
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
                "text": text_val,
            }
            batch.append((str(row.id), vec, payload))

        total_indexed += qdrant_db.upsert_job_embeddings_batch(batch)

    return total_indexed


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
    errors_by_source: Dict[str, List[str]] = {}
    duration_by_source: Dict[str, int] = {}
    cleanly_synced_sources: set[str] = set()

    def _record_source_error(err_msg: str) -> None:
        errors.append(err_msg)
        prefix = err_msg.split(":", 1)[0].strip().lower()
        errors_by_source.setdefault(prefix, []).append(err_msg)

    selected_core = (
        [normalized_filter]
        if normalized_filter in core_providers
        else ([] if normalized_filter else list(core_providers))
    )

    async def _timed(name: str, coro):
        t0 = time.perf_counter()
        res = await coro
        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        return name, elapsed_ms, res

    tasks = []
    if selected_core:
        tasks.append(_timed("core", fetch_core_sources(providers=selected_core, limit_per_board=limit_per_board)))
    if normalized_filter in (None, "smartrecruiters"):
        tasks.append(_timed("smartrecruiters", fetch_smartrecruiters_jobs(limit_per_board=limit_per_board)))
    if normalized_filter in (None, "workable"):
        tasks.append(_timed("workable", fetch_workable_jobs(limit_per_board=limit_per_board)))
    if normalized_filter in (None, "remoteok"):
        tasks.append(_timed("remoteok", fetch_remoteok_jobs()))
    if normalized_filter in (None, "jobicy"):
        tasks.append(_timed("jobicy", fetch_jobicy_jobs()))
    if normalized_filter in (None, "adzuna_in"):
        tasks.append(_timed("adzuna_in", fetch_adzuna_india_jobs()))

    if tasks:
        gathered = await asyncio.gather(*tasks, return_exceptions=True)
        for item in gathered:
            if isinstance(item, Exception):
                _record_source_error(f"sync: {item}")
                continue
            name, elapsed_ms, res = item
            if name == "core":
                core_jobs, core_errs, core_clean = res
                all_jobs.extend(core_jobs)
                for err in core_errs:
                    _record_source_error(err)
                cleanly_synced_sources.update(core_clean)
                for prov in selected_core:
                    duration_by_source[prov] = elapsed_ms
            elif name in ("smartrecruiters", "workable", "remoteok", "jobicy"):
                sub_jobs, sub_errs, sub_clean = res
                all_jobs.extend(sub_jobs)
                for err in sub_errs:
                    _record_source_error(err)
                cleanly_synced_sources.update(sub_clean)
                duration_by_source[name] = elapsed_ms
            elif name == "adzuna_in":
                adz_jobs, adz_errs = res
                all_jobs.extend(adz_jobs)
                for err in adz_errs:
                    _record_source_error(err)
                duration_by_source["adzuna_in"] = elapsed_ms

    if normalized_filter in (None, "jobspy_in"):
        t0 = time.perf_counter()
        js_jobs, js_errs = await asyncio.to_thread(fetch_jobspy_india_jobs)
        duration_by_source["jobspy_in"] = int((time.perf_counter() - t0) * 1000)
        all_jobs.extend(js_jobs)
        for err in js_errs:
            _record_source_error(err)

    touched_rows, expired_ids, metrics = upsert_and_expire_jobs(
        db=db,
        jobs=all_jobs,
        synced_sources=cleanly_synced_sources,
    )

    indexed = 0
    if index_vectors and touched_rows:
        try:
            indexed = await asyncio.to_thread(_index_job_listings_in_qdrant, touched_rows, 64)
        except Exception as exc:
            errors.append(f"qdrant_index: {exc}")

    if expired_ids:
        try:
            await asyncio.to_thread(qdrant_db.update_job_active_flags, expired_ids, False)
        except Exception as exc:
            errors.append(f"qdrant_expire: {exc}")

    now_iso = datetime.now(timezone.utc).isoformat()
    telemetry: Dict[str, Dict[str, Any]] = {}
    all_tracked_sources = set(metrics.keys()) | set(duration_by_source.keys()) | set(errors_by_source.keys())
    for src in all_tracked_sources:
        m = metrics.get(src, {"fetched": 0, "india_jobs_count": 0, "inserted": 0, "updated": 0, "expired": 0})
        src_errs = errors_by_source.get(src, [])
        telemetry[src] = {
            "fetched": m["fetched"],
            "inserted": m["inserted"],
            "updated": m["updated"],
            "expired": m["expired"],
            "india_count": m["india_jobs_count"],
            "errors": src_errs,
            "duration_ms": duration_by_source.get(src, 0),
            "last_synced_at": now_iso,
        }
        logger.info(
            "job_sync_metrics source=%s fetched=%d india_count=%d inserted=%d updated=%d expired=%d errors=%d duration_ms=%d",
            src,
            m["fetched"],
            m["india_jobs_count"],
            m["inserted"],
            m["updated"],
            m["expired"],
            len(src_errs),
            duration_by_source.get(src, 0),
        )

    save_sync_telemetry(db, telemetry)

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
        "telemetry": telemetry,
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
