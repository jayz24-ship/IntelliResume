import json
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user
from app.database.connection import get_db
from app.models.models import Match, Resume, User
from app.schemas.schemas import ResumeResponse, UserProfileUpdate, UserResponse
from app.services.matching_service import get_embedding
from app.services.nlp_service import extract_education, extract_experience, extract_skills
from app.services.parser_service import extract_text_from_file
from app.vector.qdrant_service import qdrant_db

router = APIRouter()


@router.get("/me", response_model=UserResponse)
def get_my_profile(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
def update_my_profile(
    profile_in: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    update_data = profile_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip() or None
        if field == "name" and not value:
            continue
        setattr(current_user, field, value)

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/resume", response_model=ResumeResponse)
async def upload_profile_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not file.filename or not file.filename.lower().endswith((".pdf", ".docx", ".doc")):
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Only PDF and DOCX files are supported.",
        )

    file_content = await file.read()
    try:
        raw_text = extract_text_from_file(file.filename, file_content)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if not raw_text.strip():
        raise HTTPException(status_code=400, detail="Could not extract readable text from resume.")

    skills = extract_skills(raw_text)
    education = extract_education(raw_text)
    experience = extract_experience(raw_text)

    db_resume = Resume(
        user_id=current_user.id,
        filename=file.filename,
        raw_text=raw_text,
        extracted_skills=json.dumps(skills),
        education=json.dumps(education),
        experience=json.dumps(experience),
    )
    db.add(db_resume)
    db.commit()
    db.refresh(db_resume)

    # Invalidate older cached matches for this user's previous resumes so matched jobs stay fresh.
    previous_ids = [
        r.id
        for r in db.query(Resume.id)
        .filter(Resume.user_id == current_user.id, Resume.id != db_resume.id)
        .all()
    ]
    if previous_ids:
        db.query(Match).filter(Match.resume_id.in_(previous_ids)).delete(synchronize_session=False)
        db.commit()

    # Generate transformer embedding and upsert resume vector in Qdrant.
    try:
        vector = get_embedding(raw_text[:4000])
        qdrant_db.insert_embedding(
            entity_id=str(db_resume.id),
            text=raw_text[:2000],
            vector=vector,
            entity_type="resume",
            metadata={
                "user_id": str(current_user.id),
                "filename": db_resume.filename,
            },
        )
    except Exception:
        pass

    return db_resume
