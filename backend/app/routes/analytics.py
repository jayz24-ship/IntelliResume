from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.database.connection import get_db
from app.core.deps import get_current_active_user
from app.models.models import User, Match, Resume

router = APIRouter()

@router.get("/ats-history")
def get_ats_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    user_resumes = db.query(Resume.id).filter(Resume.user_id == current_user.id).all()
    resume_ids = [r[0] for r in user_resumes]
    
    matches = db.query(Match).filter(Match.resume_id.in_(resume_ids)).limit(10).all()
    
    # Format data for Recharts LineChart mapping timestamps to ATS scores
    history = []
    for match in matches:
        history.append({
            "date": match.created_at.strftime("%Y-%m-%d"),
            "score": match.ats_score
        })
    return {"history": history}

@router.get("/resume-strength")
def get_resume_strength(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    # Simulating data aggregation of latest resume radar metrics
    return {
        "metrics": [
            {"subject": 'Keywords', "A": 85},
            {"subject": 'Format', "A": 90},
            {"subject": 'Skills', "A": 72},
            {"subject": 'Structure', "A": 88},
            {"subject": 'Grammar', "A": 95},
        ]
    }
