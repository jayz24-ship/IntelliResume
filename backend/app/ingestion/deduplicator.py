from datetime import datetime, timezone
from typing import Dict, Iterable, List, Sequence, Set, Tuple
from sqlalchemy.orm import Session

from app.ingestion.connectors import IngestedJob
from app.models.models import JobListing

# Higher priority value wins during cross-source deduplication (direct ATS beats aggregators).
SOURCE_PRIORITY: Dict[str, int] = {
    "greenhouse": 100,
    "lever": 100,
    "ashby": 100,
    "smartrecruiters": 100,
    "workable": 100,
    "remotive": 60,
    "remoteok": 60,
    "jobicy": 60,
    "arbeitnow": 55,
    "adzuna_in": 40,
    "jobspy_in": 30,
}


def deduplicate_jobs(jobs: Iterable[IngestedJob]) -> List[IngestedJob]:
    """
    Deduplicate across external_id and content_hash.
    When the same role appears on an aggregator and a direct ATS board, keep the direct ATS entry.
    """
    by_external: Dict[str, IngestedJob] = {}
    for job in jobs:
        if job.external_id not in by_external:
            by_external[job.external_id] = job

    by_hash: Dict[str, IngestedJob] = {}
    for job in by_external.values():
        existing = by_hash.get(job.content_hash)
        if not existing:
            by_hash[job.content_hash] = job
            continue
        new_prio = SOURCE_PRIORITY.get(job.source, 0)
        old_prio = SOURCE_PRIORITY.get(existing.source, 0)
        if new_prio > old_prio:
            by_hash[job.content_hash] = job

    return list(by_hash.values())


def upsert_and_expire_jobs(
    db: Session,
    jobs: Sequence[IngestedJob],
    synced_sources: Set[str],
) -> Tuple[List[JobListing], List[str], Dict[str, Dict[str, int]]]:
    """
    Upsert deduplicated jobs into `job_listings` and expire missing jobs for cleanly synced sources.
    Returns (touched_or_new_rows, expired_job_id_strings, per_source_metrics).
    """
    deduped = deduplicate_jobs(jobs)
    now = datetime.now(timezone.utc)

    ext_ids = [j.external_id for j in deduped]
    hashes = [j.content_hash for j in deduped]

    existing_by_ext: Dict[str, JobListing] = {}
    existing_by_hash: Dict[str, JobListing] = {}
    if ext_ids:
        for row in db.query(JobListing).filter(JobListing.external_id.in_(ext_ids)).all():
            existing_by_ext[row.external_id] = row
    if hashes:
        for row in db.query(JobListing).filter(JobListing.content_hash.in_(hashes)).all():
            # Keep highest priority existing row if multiple exist
            prev = existing_by_hash.get(row.content_hash)
            if not prev or SOURCE_PRIORITY.get(row.source, 0) > SOURCE_PRIORITY.get(prev.source, 0):
                existing_by_hash[row.content_hash] = row

    metrics: Dict[str, Dict[str, int]] = {}
    def _bucket(src: str) -> Dict[str, int]:
        if src not in metrics:
            metrics[src] = {"fetched": 0, "india_jobs_count": 0, "inserted": 0, "updated": 0, "expired": 0}
        return metrics[src]

    touched_for_embedding: List[JobListing] = []
    seen_external_ids_by_source: Dict[str, Set[str]] = {}

    for item in deduped:
        m = _bucket(item.source)
        m["fetched"] += 1
        if item.is_india_job:
            m["india_jobs_count"] += 1
        seen_external_ids_by_source.setdefault(item.source, set()).add(item.external_id)

        existing = existing_by_ext.get(item.external_id) or existing_by_hash.get(item.content_hash)
        if existing:
            # Never overwrite a direct ATS listing with a lower-priority aggregator listing
            if existing.external_id != item.external_id:
                existing_prio = SOURCE_PRIORITY.get(existing.source, 0)
                incoming_prio = SOURCE_PRIORITY.get(item.source, 0)
                if existing_prio > incoming_prio:
                    existing.last_seen_at = now
                    existing.is_active = True
                    continue
                # Incoming is higher-priority (e.g., ATS replacing Adzuna) -> upgrade apply_url & source
                existing.source = item.source
                existing.external_id = item.external_id
                existing.apply_url = item.apply_url

            content_changed = (
                existing.content_hash != item.content_hash
                or existing.description_clean != item.description_clean
            )
            existing.company_name = item.company_name
            existing.title = item.title
            existing.normalized_title = item.normalized_title
            existing.location = item.location
            existing.city = item.city
            existing.country = item.country
            existing.is_india_job = item.is_india_job
            existing.remote_type = item.remote_type
            existing.department = item.department
            existing.description_raw = item.description_raw
            existing.description_clean = item.description_clean
            existing.required_skills = item.required_skills
            existing.salary_range = item.salary_range
            existing.apply_url = item.apply_url
            existing.is_active = True
            existing.content_hash = item.content_hash
            existing.posted_at = item.posted_at
            existing.last_seen_at = now
            m["updated"] += 1
            if content_changed:
                touched_for_embedding.append(existing)
        else:
            row = JobListing(
                external_id=item.external_id,
                source=item.source,
                company_name=item.company_name,
                title=item.title,
                normalized_title=item.normalized_title,
                location=item.location,
                city=item.city,
                country=item.country,
                is_india_job=item.is_india_job,
                remote_type=item.remote_type,
                department=item.department,
                description_raw=item.description_raw,
                description_clean=item.description_clean,
                required_skills=item.required_skills,
                salary_range=item.salary_range,
                apply_url=item.apply_url,
                is_active=True,
                content_hash=item.content_hash,
                posted_at=item.posted_at,
                last_seen_at=now,
            )
            db.add(row)
            m["inserted"] += 1
            touched_for_embedding.append(row)

    # Mark missing roles from cleanly synced sources as inactive
    expired_ids: List[str] = []
    for src in synced_sources:
        seen_ids = seen_external_ids_by_source.get(src, set())
        if not seen_ids:
            continue
        stale_rows = (
            db.query(JobListing)
            .filter(
                JobListing.source == src,
                JobListing.is_active.is_(True),
                ~JobListing.external_id.in_(seen_ids),
            )
            .all()
        )
        for stale in stale_rows:
            stale.is_active = False
            expired_ids.append(str(stale.id))
            _bucket(src)["expired"] += 1

    db.commit()
    for row in touched_for_embedding:
        db.refresh(row)

    return touched_for_embedding, expired_ids, metrics
