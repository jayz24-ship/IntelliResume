from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.models.models import User, Resume
from app.database.connection import get_db
from app.core.deps import get_current_active_user
from app.schemas.schemas import ResumeResponse
from app.services.parser_service import extract_text_from_file
from app.services.nlp_service import extract_skills, extract_education, extract_experience
import json

router = APIRouter()


@router.get("/", response_model=List[ResumeResponse])
def list_my_resumes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.id.desc())
        .all()
    )

@router.post("/upload", response_model=ResumeResponse)
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    if not file.filename.endswith(('.pdf', '.docx', '.doc')):
        raise HTTPException(status_code=400, detail="Invalid file type. Only PDF and DOCX are supported.")

    file_content = await file.read()
    
    try:
        raw_text = extract_text_from_file(file.filename, file_content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
        
    # Process text using NLP
    skills = extract_skills(raw_text)
    education = extract_education(raw_text)
    experience = extract_experience(raw_text)
    
    # Create DB entry
    db_resume = Resume(
        user_id=current_user.id,
        filename=file.filename,
        raw_text=raw_text,
        extracted_skills=json.dumps(skills),
        education=json.dumps(education),
        experience=json.dumps(experience)
    )
    db.add(db_resume)
    db.commit()
    db.refresh(db_resume)
    
    return ResumeResponse(
        id=db_resume.id,
        user_id=db_resume.user_id,
        filename=db_resume.filename,
        raw_text=db_resume.raw_text,
        extracted_skills=db_resume.extracted_skills,
        education=db_resume.education,
        experience=db_resume.experience,
        created_at=db_resume.created_at
    )

@router.get("/{id}", response_model=ResumeResponse)
def get_resume(id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    resume = db.query(Resume).filter(Resume.id == id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
        
    if resume.user_id != current_user.id and current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Not authorized to view this resume")
        
    return resume

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    resume = db.query(Resume).filter(Resume.id == id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
        
    if resume.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this resume")
        
    db.delete(resume)
    db.commit()
    return None
