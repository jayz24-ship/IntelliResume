import json
from typing import Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.ai.insights import insight_engine
from app.core.deps import get_current_active_user
from app.database.connection import get_db
from app.ingestion.connectors import compute_content_hash, normalize_job_title
from app.ingestion.location_normalizer import normalize_location
from app.models.models import Job, JobListing, Resume, User
from app.schemas.schemas import (
    JobCreate,
    JobListingResponse,
    JobSyncTriggerResponse,
    MatchResumeRequest,
    MatchedJobItem,
    MatchedJobsResponse,
)
from app.services.matching_service import get_embedding, semantic_match
from app.services.nlp_service import extract_skills
from app.vector.qdrant_service import qdrant_db
from app.worker.job_sync_tasks import (
    _index_job_listings_in_qdrant,
    load_sync_telemetry,
    run_sync_pipeline,
    sync_all_job_sources,
)

router = APIRouter()


def _parse_resume_skills(raw: Optional[str]) -> List[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(s).strip().lower() for s in parsed if str(s).strip()]
    except Exception:
        pass
    return [s.strip().lower() for s in raw.split(",") if s.strip()]


def _run_matching(
    db: Session,
    current_user: User,
    resume_id: Optional[int] = None,
    india_only: Optional[bool] = None,
    city: Optional[str] = None,
    remote_only: bool = False,
    limit: int = 25,
) -> MatchedJobsResponse:
    resume_query = db.query(Resume).filter(Resume.user_id == current_user.id)
    if resume_id is not None:
        resume = resume_query.filter(Resume.id == resume_id).first()
    else:
        resume = resume_query.order_by(Resume.id.desc()).first()

    if not resume:
        return MatchedJobsResponse(has_resume=False, matches=[])

    resume_skills = _parse_resume_skills(resume.extracted_skills) or extract_skills(resume.raw_text)
    resume_skills_set = set(resume_skills)

    # Check if user's profile location prefers India
    profile_india = bool(
        current_user.location and normalize_location(current_user.location).is_india_job
    )
    strict_india = bool(india_only) if india_only is not None else False

    query_text = resume.raw_text[:4000]
    if current_user.headline:
        query_text = f"Target Role: {current_user.headline}\n{query_text}"

    # 1. Query Qdrant `job_embeddings` with region/active filters
    vector_scores_by_id: Dict[str, float] = {}
    try:
        resume_vector = get_embedding(query_text)
        hits = qdrant_db.search_job_embeddings(
            vector=resume_vector,
            limit=max(limit * 3, 50),
            india_only=strict_india,
            city=city.strip() if city and city.strip() else None,
            remote_only=remote_only,
            active_only=True,
        )
        for hit in hits:
            payload = hit.payload or {}
            jid = payload.get("job_id")
            if jid:
                vector_scores_by_id[str(jid)] = max(0.0, min(1.0, float(hit.score)))
    except Exception:
        pass

    # 2. Load candidate JobListing rows from PostgreSQL (or FAISS fallback if Qdrant returned 0 hits)
    base_query = db.query(JobListing).filter(JobListing.is_active.is_(True))
    if strict_india:
        base_query = base_query.filter(JobListing.is_india_job.is_(True))
    if city and city.strip():
        base_query = base_query.filter(JobListing.city.ilike(city.strip()))
    if remote_only:
        base_query = base_query.filter(JobListing.remote_type == "remote")

    if vector_scores_by_id:
        candidate_uuids = []
        for s in vector_scores_by_id:
            try:
                candidate_uuids.append(UUID(s))
            except ValueError:
                pass
        candidate_jobs = (
            base_query.filter(JobListing.id.in_(candidate_uuids)).all() if candidate_uuids else []
        )
    else:
        candidate_jobs = base_query.order_by(JobListing.is_india_job.desc(), JobListing.created_at.desc()).limit(200).all()
        if candidate_jobs:
            docs = [f"{j.title}\n{j.description_clean[:1500]}" for j in candidate_jobs]
            faiss_hits = semantic_match(query_text, docs, top_k=min(len(docs), max(limit * 2, 30)))
            for hit in faiss_hits:
                job = candidate_jobs[hit["document_index"]]
                vector_scores_by_id[str(job.id)] = max(0.0, min(1.0, float(hit["similarity_score"])))
            candidate_jobs = [j for j in candidate_jobs if str(j.id) in vector_scores_by_id]

    if not candidate_jobs:
        return MatchedJobsResponse(
            has_resume=True,
            resume_id=resume.id,
            resume_filename=resume.filename,
            resume_skills=sorted(resume_skills_set),
            matches=[],
        )

    preferred_remote = (current_user.work_mode or "").lower() == "remote"

    scored_items: List[MatchedJobItem] = []
    for job in candidate_jobs:
        fit = insight_engine.build_candidate_job_fit(
            resume_skills=resume_skills,
            job_title=job.title,
            company_name=job.company_name,
            job_description=job.description_clean,
            job_required_skills=job.required_skills if isinstance(job.required_skills, list) else None,
            city=job.city,
            country=job.country,
            is_india_job=bool(job.is_india_job),
        )
        matched_skills = fit["matched_skills"]
        missing_skills = fit["missing_skills"]
        total_req = len(matched_skills) + len(missing_skills)

        vec_sim = vector_scores_by_id.get(str(job.id), 0.0)
        skill_ratio = (len(matched_skills) / total_req) if total_req else vec_sim

        location_boost = 0.0
        if preferred_remote and job.remote_type == "remote":
            location_boost += 3.0
        if (profile_india or strict_india) and job.is_india_job:
            location_boost += 4.0

        blended = (min(1.0, vec_sim * 1.25) * 58.0) + (skill_ratio * 35.0) + location_boost
        match_score = round(min(99.0, max(15.0, blended)), 1)

        scored_items.append(
            MatchedJobItem(
                id=job.id,
                external_id=job.external_id,
                source=job.source,
                company_name=job.company_name,
                title=job.title,
                location=job.location,
                city=job.city,
                country=job.country,
                is_india_job=bool(job.is_india_job),
                remote_type=job.remote_type,
                department=job.department,
                salary_range=job.salary_range,
                apply_url=job.apply_url,
                description_clean=job.description_clean,
                posted_at=job.posted_at,
                match_score=match_score,
                vector_score=round(vec_sim * 100.0, 1),
                matched_skills=matched_skills,
                missing_skills=missing_skills,
                fit_summary=fit["fit_summary"],
            )
        )

    scored_items.sort(key=lambda item: item.match_score, reverse=True)

    return MatchedJobsResponse(
        has_resume=True,
        resume_id=resume.id,
        resume_filename=resume.filename,
        resume_skills=sorted(resume_skills_set),
        matches=scored_items[:limit],
    )


@router.post("/create", response_model=JobListingResponse)
def create_job(
    job_in: JobCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can create jobs")

    # Save legacy Job row for recruiter FK compatibility
    legacy_job = Job(
        recruiter_id=current_user.id,
        title=job_in.title,
        description=job_in.description,
        required_skills=job_in.required_skills,
        company_name=job_in.company_name,
        location=job_in.location,
        is_remote=job_in.is_remote,
        employment_type=job_in.employment_type,
        department=job_in.department,
        salary_text=job_in.salary_text,
        source_provider="recruiter",
        apply_url=job_in.apply_url,
    )
    db.add(legacy_job)
    db.commit()
    db.refresh(legacy_job)

    norm_loc = normalize_location(
        job_in.location,
        description=job_in.description,
        remote_hint=job_in.is_remote,
        source="recruiter",
    )
    norm_title = normalize_job_title(job_in.title)
    skills = _parse_resume_skills(job_in.required_skills) or extract_skills(
        f"{job_in.title}\n{job_in.description}"
    )
    company = job_in.company_name or "Company"
    listing = JobListing(
        external_id=f"recruiter_{legacy_job.id}",
        source="recruiter",
        company_name=company,
        title=job_in.title,
        normalized_title=norm_title,
        location=norm_loc.location,
        city=norm_loc.city,
        country=norm_loc.country,
        is_india_job=norm_loc.is_india_job,
        remote_type=norm_loc.remote_type,
        department=job_in.department,
        description_raw=job_in.description,
        description_clean=job_in.description,
        required_skills=skills,
        salary_range=job_in.salary_text,
        apply_url=job_in.apply_url or "",
        is_active=True,
        content_hash=compute_content_hash(company, norm_title, norm_loc.city, norm_loc.country),
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)

    try:
        _index_job_listings_in_qdrant([listing])
    except Exception:
        pass

    return listing


@router.get("/sources")
def get_job_sources(db: Session = Depends(get_db)):
    rows = (
        db.query(JobListing.source, func.count(JobListing.id))
        .filter(JobListing.is_active.is_(True))
        .group_by(JobListing.source)
        .all()
    )
    counts = {source: count for source, count in rows}

    india_rows = (
        db.query(JobListing.source, func.count(JobListing.id))
        .filter(JobListing.is_active.is_(True), JobListing.is_india_job.is_(True))
        .group_by(JobListing.source)
        .all()
    )
    india_by_source = {source: count for source, count in india_rows}

    india_count = (
        db.query(func.count(JobListing.id))
        .filter(JobListing.is_active.is_(True), JobListing.is_india_job.is_(True))
        .scalar()
        or 0
    )
    city_rows = (
        db.query(JobListing.city, func.count(JobListing.id))
        .filter(JobListing.is_active.is_(True), JobListing.is_india_job.is_(True), JobListing.city.isnot(None))
        .group_by(JobListing.city)
        .order_by(func.count(JobListing.id).desc())
        .all()
    )

    telemetry = load_sync_telemetry(db)
    all_sources = sorted(set(counts.keys()) | set(telemetry.keys()))
    sources_breakdown = {}
    for src in all_sources:
        t = telemetry.get(src, {})
        sources_breakdown[src] = {
            "active_count": counts.get(src, 0),
            "india_count": india_by_source.get(src, t.get("india_count", 0)),
            "fetched": t.get("fetched", 0),
            "inserted": t.get("inserted", 0),
            "updated": t.get("updated", 0),
            "expired": t.get("expired", 0),
            "errors": t.get("errors", []),
            "duration_ms": t.get("duration_ms", 0),
            "last_synced_at": t.get("last_synced_at"),
        }

    return {
        "total_jobs": sum(counts.values()),
        "india_jobs_count": india_count,
        "counts": counts,
        "india_cities": {city: count for city, count in city_rows},
        "sources": sources_breakdown,
    }


@router.get("/matched", response_model=MatchedJobsResponse)
def get_matched_jobs(
    india_only: Optional[bool] = None,
    city: Optional[str] = None,
    remote_only: bool = False,
    limit: int = Query(default=25, ge=1, le=60),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _run_matching(
        db=db,
        current_user=current_user,
        india_only=india_only,
        city=city,
        remote_only=remote_only,
        limit=limit,
    )


@router.post("/match-resume", response_model=MatchedJobsResponse)
def match_resume_to_jobs(
    payload: MatchResumeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _run_matching(
        db=db,
        current_user=current_user,
        resume_id=payload.resume_id,
        india_only=payload.india_only,
        city=payload.city,
        remote_only=payload.remote_only,
        limit=max(1, min(payload.limit, 60)),
    )


@router.post("/sync/trigger", response_model=JobSyncTriggerResponse)
async def trigger_job_sync(
    source: Optional[str] = None,
    use_celery: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if use_celery:
        try:
            task = sync_all_job_sources.delay(source_filter=source)
            return JobSyncTriggerResponse(mode="celery", task_id=task.id)
        except Exception:
            pass

    result = await run_sync_pipeline(db=db, source_filter=source, index_vectors=True)
    return JobSyncTriggerResponse(mode="inline", **result)


@router.post("/sync", response_model=JobSyncTriggerResponse, include_in_schema=False)
async def sync_jobs_compat(
    source: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = await run_sync_pipeline(db=db, source_filter=source, index_vectors=True)
    return JobSyncTriggerResponse(mode="inline", **result)


@router.get("/", response_model=List[JobListingResponse])
@router.get("", response_model=List[JobListingResponse], include_in_schema=False)
def get_jobs(
    search: Optional[str] = None,
    city: Optional[str] = None,
    india_only: bool = False,
    prioritize_india: bool = True,
    remote_type: Optional[str] = None,
    source: Optional[str] = None,
    company: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=250),
    offset: int = Query(default=0, ge=0),
    skip: Optional[int] = Query(default=None, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(JobListing).filter(JobListing.is_active.is_(True))

    if india_only:
        query = query.filter(JobListing.is_india_job.is_(True))

    if city and city.strip() and city.strip().lower() != "all":
        query = query.filter(JobListing.city.ilike(city.strip()))

    if remote_type and remote_type.strip().lower() != "all":
        query = query.filter(JobListing.remote_type == remote_type.strip().lower())

    if source and source.strip().lower() != "all":
        query = query.filter(JobListing.source == source.strip().lower())

    if company and company.strip():
        query = query.filter(JobListing.company_name.ilike(f"%{company.strip()}%"))

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                JobListing.title.ilike(term),
                JobListing.company_name.ilike(term),
                JobListing.description_clean.ilike(term),
                JobListing.location.ilike(term),
                JobListing.city.ilike(term),
            )
        )

    order_clauses = []
    if prioritize_india:
        order_clauses.append(JobListing.is_india_job.desc())
    order_clauses.extend([JobListing.posted_at.desc().nullslast(), JobListing.created_at.desc()])

    row_offset = skip if skip is not None else offset
    return query.order_by(*order_clauses).offset(row_offset).limit(limit).all()


@router.get("/{id}", response_model=JobListingResponse)
def get_job(id: str, db: Session = Depends(get_db)):
    try:
        job_uuid = UUID(id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Job not found")
    job = db.query(JobListing).filter(JobListing.id == job_uuid).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
