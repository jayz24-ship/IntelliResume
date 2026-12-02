import asyncio
import json
from typing import Any, Dict, Optional
from sqlalchemy.orm import Session

from app.ai.llm_client import generate_chat_completion
from app.models.models import Job, Match, Resume, User
from app.services.ats_service import calculate_ats_score
from app.services.matching_service import get_embedding
from app.vector.qdrant_service import qdrant_db


class CareerAssistantRAG:
    """
    RAG Pipeline for AI Career Assistant.
    Combines authenticated user profile, uploaded resumes, and ATS match history
    from NeonDB with Qdrant job retrieval, then generates responses via OpenRouter.
    """

    def _collect_user_snapshot(self, user_id: int, db: Optional[Session]) -> Dict[str, Any]:
        snapshot: Dict[str, Any] = {
            "user": None,
            "resumes": [],
            "matches": [],
            "baseline_check": None,
        }
        if db is None:
            return snapshot

        user = db.query(User).filter(User.id == user_id).first()
        if user:
            snapshot["user"] = {
                "id": user.id,
                "name": user.name.strip(),
                "email": user.email,
                "role": user.role.value if hasattr(user.role, "value") else str(user.role),
            }

        resumes = (
            db.query(Resume)
            .filter(Resume.user_id == user_id)
            .order_by(Resume.id.desc())
            .all()
        )
        snapshot["resumes"] = resumes
        if not resumes:
            return snapshot

        matches = (
            db.query(Match, Job)
            .join(Job, Match.job_id == Job.id)
            .filter(Match.resume_id.in_([r.id for r in resumes]))
            .order_by(Match.created_at.desc(), Match.id.desc())
            .limit(8)
            .all()
        )
        snapshot["matches"] = matches

        if not matches:
            sample_job = db.query(Job).filter(Job.is_active.is_(True)).order_by(Job.id.desc()).first()
            if sample_job:
                req_skills = json.loads(sample_job.required_skills) if sample_job.required_skills else []
                preview = calculate_ats_score(resumes[0].raw_text, sample_job.description, req_skills)
                snapshot["baseline_check"] = (sample_job, preview)

        return snapshot

    def _format_user_context(self, snapshot: Dict[str, Any]) -> str:
        parts = []
        user = snapshot["user"]
        if user:
            parts.append(
                f"Account User: {user['name']} | Email: {user['email']} | Role: {user['role']}"
            )

        resumes = snapshot["resumes"]
        if not resumes:
            parts.append("Uploaded Resumes: None yet.")
            return "\n".join(parts)

        parts.append(f"Total Uploaded Resumes: {len(resumes)}")
        for r in resumes[:3]:
            uploaded_at = r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "unknown"
            parts.append(f"  - Resume #{r.id}: {r.filename} (uploaded {uploaded_at})")

        latest = resumes[0]
        parts.extend([
            f"Latest Active Resume: {latest.filename} (id={latest.id})",
            f"Extracted Skills: {latest.extracted_skills or '[]'}",
            f"Education: {latest.education or '[]'}",
            f"Experience Highlights: {latest.experience or '[]'}",
            f"Resume Text Excerpt:\n{latest.raw_text[:2000]}",
        ])

        matches = snapshot["matches"]
        if matches:
            parts.append("Saved ATS Match Scores:")
            for match, job in matches:
                company = f" at {job.company_name}" if job.company_name else ""
                parts.append(
                    f"- {job.title}{company} (Job #{job.id}): ATS Score = {match.ats_score}% | "
                    f"Matched Skills: {match.matched_skills or '[]'} | "
                    f"Missing Skills: {match.missing_skills or '[]'}"
                )
        elif snapshot["baseline_check"]:
            sample_job, preview = snapshot["baseline_check"]
            company = f" at {sample_job.company_name}" if sample_job.company_name else ""
            parts.append(
                "No saved ATS runs yet. Quick baseline check against latest open role "
                f"({sample_job.title}{company}): ATS Score = {preview['ats_score']}% | "
                f"Matched: {preview['matched_skills']} | Missing: {preview['missing_skills']}"
            )
        else:
            parts.append("Saved ATS Match Scores: None yet.")

        return "\n".join(parts)

    @staticmethod
    def _offline_fallback(snapshot: Dict[str, Any], error_msg: str) -> str:
        user = snapshot.get("user")
        resumes = snapshot.get("resumes") or []
        matches = snapshot.get("matches") or []
        name = user["name"] if user else "there"

        lines = [
            f"Hi {name}, the AI service is temporarily unavailable ({error_msg}). Here is your live profile summary from NeonDB:"
        ]
        if resumes:
            latest = resumes[0]
            lines.append(f"• Latest Resume: {latest.filename} ({len(resumes)} uploaded)")
            lines.append(f"• Extracted Skills: {latest.extracted_skills or '[]'}")
        else:
            lines.append("• No resume uploaded yet. Upload a PDF/DOCX on the Dashboard first.")

        if matches:
            lines.append("• Recent ATS Scores:")
            for match, job in matches[:3]:
                company = f" at {job.company_name}" if job.company_name else ""
                lines.append(f"  - {job.title}{company}: {match.ats_score}%")
        else:
            lines.append("• No saved ATS matches yet — click 'ATS Match' on any role in Job Matches.")

        return "\n".join(lines)

    def _retrieve_jobs_sync(self, user_query: str) -> list:
        query_vector = get_embedding(user_query)
        return qdrant_db.search_similar(query_vector, entity_type="job", limit=4)

    async def chat(self, user_query: str, user_id: int, db: Optional[Session] = None) -> str:
        relevant_jobs = []
        try:
            relevant_jobs = await asyncio.wait_for(
                asyncio.to_thread(self._retrieve_jobs_sync, user_query),
                timeout=35.0,
            )
        except Exception:
            relevant_jobs = []

        context_text = ""
        for hit in relevant_jobs:
            context_text += f"---\n{hit.payload.get('text', '')}\n"

        if not context_text and db is not None:
            recent_jobs = db.query(Job).filter(Job.is_active.is_(True)).order_by(Job.id.desc()).limit(4).all()
            for job in recent_jobs:
                context_text += (
                    f"---\n{job.title} at {job.company_name or 'Company'} ({job.location or 'Remote'})\n"
                    f"Skills: {job.required_skills or '[]'}\n{job.description[:600]}\n"
                )

        snapshot = self._collect_user_snapshot(user_id=user_id, db=db)
        user_context = self._format_user_context(snapshot)

        augmented_prompt = f"""
Use the authenticated candidate's account info, uploaded resume details, saved ATS scores, and retrieved job postings below to answer their question accurately.
Do not invent fake ATS scores or missing facts. If they haven't uploaded a resume or run an ATS match yet, explain clearly how to do so on the Dashboard or Job Matches page.

AUTHENTICATED USER & RESUME/ATS CONTEXT:
{user_context}

RETRIEVED JOBS CONTEXT:
{context_text or "No matching jobs indexed yet."}

USER QUERY:
{user_query}

Provide a clear, concise, actionable response.
"""

        messages = [
            {
                "role": "system",
                "content": "You are an expert AI Career Assistant and Resume Coach for IntelliResume. Format responses cleanly in markdown.",
            },
            {
                "role": "user",
                "content": augmented_prompt,
            },
        ]

        try:
            return await generate_chat_completion(messages, temperature=0.4, max_tokens=900)
        except Exception as e:
            return self._offline_fallback(snapshot, str(e))


rag_chatbot = CareerAssistantRAG()
