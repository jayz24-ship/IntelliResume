import asyncio
import json
from typing import Optional, Union
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.ai.llm_client import generate_chat_completion
from app.core.deps import get_current_active_user
from app.database.connection import get_db
from app.models.models import JobListing, Resume, User
from app.schemas.schemas import CareerAssistantRequest, CareerAssistantResponse
from app.services.ats_service import calculate_ats_score
from app.services.matching_service import get_embedding
from app.services.nlp_service import extract_skills
from app.vector.qdrant_service import qdrant_db

router = APIRouter()


def _find_job_listing(selected_job_id: Optional[Union[str, int]], db: Session) -> Optional[JobListing]:
    if selected_job_id is None:
        return None
    try:
        job_uuid = UUID(str(selected_job_id))
        return db.query(JobListing).filter(JobListing.id == job_uuid).first()
    except ValueError:
        return None


def _load_copilot_context(
    user: User,
    selected_job_id: Optional[Union[str, int]],
    user_message: str,
    db: Session,
) -> dict:
    resume = (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.id.desc())
        .first()
    )

    target_job = _find_job_listing(selected_job_id, db)

    qdrant_snippets = []
    try:
        query_text = user_message
        if resume and "fit" in user_message.lower():
            query_text = f"{user_message}\n{resume.raw_text[:1000]}"
        vec = get_embedding(query_text)
        hits = qdrant_db.search_job_embeddings(vec, limit=4, active_only=True)
        for hit in hits:
            payload = hit.payload or {}
            qdrant_snippets.append(payload.get("text", ""))
            if target_job is None and payload.get("job_id"):
                target_job = _find_job_listing(payload["job_id"], db)
    except Exception:
        pass

    if target_job is None:
        target_job = (
            db.query(JobListing)
            .filter(JobListing.is_active.is_(True))
            .order_by(JobListing.is_india_job.desc(), JobListing.created_at.desc())
            .first()
        )

    ats_summary = None
    if resume and target_job:
        req_skills = (
            [str(s) for s in target_job.required_skills]
            if isinstance(target_job.required_skills, list)
            else []
        )
        if not req_skills:
            req_skills = extract_skills(f"{target_job.title}\n{target_job.description_clean}")
        ats_summary = calculate_ats_score(resume.raw_text, target_job.description_clean, req_skills)

    return {
        "resume": resume,
        "target_job": target_job,
        "ats_summary": ats_summary,
        "qdrant_snippets": qdrant_snippets,
    }


@router.post("/career-assistant", response_model=CareerAssistantResponse)
async def career_assistant_chat(
    request: CareerAssistantRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    ctx = await asyncio.wait_for(
        asyncio.to_thread(
            _load_copilot_context,
            current_user,
            request.selected_job_id,
            request.message,
            db,
        ),
        timeout=35.0,
    )

    resume: Optional[Resume] = ctx["resume"]
    target_job: Optional[JobListing] = ctx["target_job"]
    ats_summary = ctx["ats_summary"]

    profile_lines = [
        f"Name: {current_user.name.strip()}",
        f"Email: {current_user.email}",
        f"Headline / Target Role: {current_user.headline or 'Not set'}",
        f"Location: {current_user.location or 'Not set'}",
        f"Years of Experience: {current_user.years_experience if current_user.years_experience is not None else 'Not set'}",
        f"Preferred Work Mode: {current_user.work_mode or 'Remote'}",
    ]

    if resume:
        resume_block = (
            f"Active Resume: {resume.filename}\n"
            f"Extracted Skills: {resume.extracted_skills or '[]'}\n"
            f"Education: {resume.education or '[]'}\n"
            f"Experience Highlights: {resume.experience or '[]'}\n"
            f"Resume Text:\n{resume.raw_text[:2500]}"
        )
    else:
        resume_block = "No resume uploaded yet. Advise the user to upload their PDF/DOCX resume on the Profile (/profile) page."

    if target_job:
        loc_display = (
            f"{target_job.city}, {target_job.country}"
            if target_job.city
            else f"{target_job.location} ({target_job.country})"
        )
        job_block = (
            f"Target Job ({target_job.id}): {target_job.title} at {target_job.company_name}\n"
            f"Location: {loc_display} | Remote Type: {target_job.remote_type} | Source: {target_job.source}\n"
            f"Salary Range: {target_job.salary_range or 'Not disclosed'}\n"
            f"Required Skills: {json.dumps(target_job.required_skills or [])}\n"
            f"Description:\n{target_job.description_clean[:2400]}"
        )
    else:
        job_block = "No active jobs available in database."

    ats_block = (
        f"Computed ATS Score: {ats_summary['ats_score']}%\n"
        f"Matched Skills: {ats_summary['matched_skills']}\n"
        f"Missing / Gap Skills: {ats_summary['missing_skills']}"
        if ats_summary
        else "ATS match not computed (resume or target job missing)."
    )

    history_text = "\n".join(
        f"{'User' if t.role == 'user' else 'Assistant'}: {t.content}"
        for t in request.history[-6:]
    )

    prompt = f"""
You are the IntelliResume Career Copilot. Answer the candidate's question using their real profile, active resume, target job description, and computed ATS/skill gap data below.
Format your response cleanly with concise markdown headings, bullet points, and **bold** highlights for key skills or metrics. Never invent skills or scores not present in the context.

CANDIDATE PROFILE:
{chr(10).join(profile_lines)}

ACTIVE RESUME:
{resume_block}

SELECTED / TOP MATCHED JOB:
{job_block}

ATS & SKILL GAP ANALYSIS:
{ats_block}

RECENT CONVERSATION HISTORY:
{history_text or "None"}

USER MESSAGE:
{request.message}
"""

    messages = [
        {
            "role": "system",
            "content": "You are an expert AI Career Copilot and Technical Recruiter. Format your response cleanly with concise markdown headings, bullet points, and **bold** highlights.",
        },
        {
            "role": "user",
            "content": prompt,
        },
    ]

    try:
        reply = await generate_chat_completion(messages, temperature=0.4, max_tokens=900)
    except Exception as exc:
        if ats_summary and target_job:
            reply = (
                f"**Fit Summary for {target_job.title} at {target_job.company_name}**\n\n"
                f"- **ATS Score:** **{ats_summary['ats_score']}%**\n"
                f"- **Matched Skills:** {', '.join(ats_summary['matched_skills']) or 'None detected'}\n"
                f"- **Missing / Gap Skills:** {', '.join(ats_summary['missing_skills']) or 'None'}\n\n"
                f"*(AI service is temporarily unavailable: {exc})*"
            )
        elif resume:
            reply = (
                f"Your active resume **{resume.filename}** is loaded with skills `{resume.extracted_skills or '[]'}`.\n\n"
                f"*(AI service is temporarily unavailable: {exc})*"
            )
        else:
            reply = "You haven't uploaded a resume yet. Go to **Profile** (`/profile`) to upload your PDF/DOCX resume so I can analyze your fit and tailorable skills."

    return CareerAssistantResponse(
        response=reply,
        selected_job_id=str(target_job.id) if target_job else None,
        selected_job_title=target_job.title if target_job else None,
        selected_job_company=target_job.company_name if target_job else None,
    )
