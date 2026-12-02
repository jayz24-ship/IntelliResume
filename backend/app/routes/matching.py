from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.models.models import User, Resume, Job, Match
from app.database.connection import get_db
from app.core.deps import get_current_active_user
from app.services.ats_service import calculate_ats_score
from app.schemas.schemas import MatchResult
from app.services.matching_service import semantic_match
import json
from pydantic import BaseModel
from typing import List, Any

router = APIRouter()

class ResumeJobPair(BaseModel):
    resume_id: int
    job_id: int

@router.post("/ats-score", response_model=MatchResult)
def get_ats_score(
    pair: ResumeJobPair,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    resume = db.query(Resume).filter(Resume.id == pair.resume_id).first()
    job = db.query(Job).filter(Job.id == pair.job_id).first()
    
    if not resume or not job:
        raise HTTPException(status_code=404, detail="Resume or Job not found")
        
    req_skills = json.loads(job.required_skills) if job.required_skills else []
    
    # Calculate ATS Score
    score_data = calculate_ats_score(resume.raw_text, job.description, req_skills)
    
    # Save Match to DB
    db_match = Match(
        resume_id=resume.id,
        job_id=job.id,
        ats_score=float(score_data["ats_score"]),
        matched_skills=json.dumps(score_data["matched_skills"]),
        missing_skills=json.dumps(score_data["missing_skills"])
    )
    db.add(db_match)
    db.commit()
    
    return MatchResult(
        job_id=job.id,
        resume_id=resume.id,
        ats_score=score_data["ats_score"],
        matched_skills=score_data["matched_skills"],
        missing_skills=score_data["missing_skills"],
        improvement_suggestions=score_data["improvement_suggestions"]
    )

@router.get("/recommend/jobs")
def recommend_jobs(
    resume_id: int, 
    top_k: int = 5,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
        
    all_jobs = db.query(Job).all()
    if not all_jobs:
        return []
        
    job_docs = [j.description for j in all_jobs]
    results = semantic_match(resume.raw_text, job_docs, top_k)
    
    recommended = []
    for res in results:
        job = all_jobs[res["document_index"]]
        recommended.append({
            "job_id": job.id,
            "title": job.title,
            "company_name": job.company_name,
            "location": job.location,
            "is_remote": job.is_remote,
            "source_provider": job.source_provider,
            "apply_url": job.apply_url,
            "similarity_score": res["similarity_score"],
        })
    return recommended

@router.get("/recommend/candidates")
def recommend_candidates(
    job_id: int, 
    top_k: int = 5,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can view recommended candidates")

    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    all_resumes = db.query(Resume).all()
    if not all_resumes:
        return []
        
    resume_docs = [r.raw_text for r in all_resumes]
    results = semantic_match(job.description, resume_docs, top_k)
    
    recommended = []
    for res in results:
        resume = all_resumes[res["document_index"]]
        recommended.append({
            "resume_id": resume.id,
            "candidate_id": resume.user_id,
            "similarity_score": res["similarity_score"]
        })
    return recommended
