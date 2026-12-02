import json
import re
from typing import Any, Dict, List, Optional

from app.ai.llm_client import generate_chat_completion
from app.services.nlp_service import extract_skills


def _extract_json_payload(raw_text: str) -> Any:
    """Safely parse JSON from LLM output, stripping markdown code fences or surrounding prose."""
    if not raw_text or not isinstance(raw_text, str):
        return None

    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned, re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    for open_ch, close_ch in (("{", "}"), ("[", "]")):
        start = cleaned.find(open_ch)
        end = cleaned.rfind(close_ch)
        if start != -1 and end > start:
            try:
                return json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError:
                continue
    return None


class RecruiterInsightEngine:
    """AI insights for candidate-job fit analysis, hiring risk assessment, and skill demand forecasting."""

    def build_candidate_job_fit(
        self,
        resume_skills: List[str],
        job_title: str,
        company_name: str,
        job_description: str,
        job_required_skills: Optional[List[str]] = None,
        city: Optional[str] = None,
        country: Optional[str] = None,
        is_india_job: bool = False,
    ) -> Dict[str, Any]:
        """Compute deterministic matched/missing skills and a concise fit summary for a role."""
        resume_set = {s.strip().lower() for s in resume_skills if s and s.strip()}
        raw_job_skills = job_required_skills or extract_skills(f"{job_title}\n{job_description}")
        unique_job_skills = list(
            dict.fromkeys(s.strip().lower() for s in raw_job_skills if s and s.strip())
        )

        matched_skills = [s for s in unique_job_skills if s in resume_set]
        missing_skills = [s for s in unique_job_skills if s not in resume_set]

        loc_label = f"{city}, {country}" if city and country else (country or "Remote")
        if is_india_job and country == "India":
            loc_label = f"{city}, India" if city else "India"

        if matched_skills and missing_skills:
            fit_summary = (
                f"Strong overlap in {', '.join(matched_skills[:4])} for {job_title} at {company_name} ({loc_label}); "
                f"highlight or build {', '.join(missing_skills[:3])} to strengthen fit."
            )
        elif matched_skills:
            fit_summary = (
                f"Matches core requirements ({', '.join(matched_skills[:4])}) for {job_title} at {company_name} ({loc_label})."
            )
        elif missing_skills:
            fit_summary = (
                f"Semantic role alignment with {job_title} at {company_name} ({loc_label}); "
                f"key missing skills include {', '.join(missing_skills[:4])}."
            )
        else:
            fit_summary = f"Aligned with {job_title} at {company_name} ({loc_label}) based on semantic role context."

        return {
            "matched_skills": matched_skills,
            "missing_skills": missing_skills,
            "fit_summary": fit_summary,
        }

    async def assess_hiring_risk(self, resume_text: str, job_description: str) -> Dict[str, Any]:
        default_risk = {
            "risk_level": "Medium",
            "risk_factors": [
                "Unable to complete automated AI risk assessment; manual review recommended."
            ],
        }

        prompt = f"""
        Analyze this candidate's resume against the target role. Identify specific hiring risks such as frequent job hopping,
        exaggerated metrics, or crucial missing foundational skills. Return ONLY a valid JSON object with keys:
        "risk_level" ("Low", "Medium", or "High") and "risk_factors" (array of strings).

        Resume:
        {resume_text}

        Job Description:
        {job_description}
        """
        messages = [
            {
                "role": "system",
                "content": "You are a senior technical recruiter and hiring risk analyst. Respond with valid JSON only.",
            },
            {"role": "user", "content": prompt},
        ]
        try:
            raw_reply = await generate_chat_completion(messages, temperature=0.2, max_tokens=600)
            result = _extract_json_payload(raw_reply)
            if isinstance(result, dict):
                risk_level = result.get("risk_level")
                risk_factors = result.get("risk_factors")
                if risk_level in {"Low", "Medium", "High"} and isinstance(risk_factors, list):
                    return {
                        "risk_level": risk_level,
                        "risk_factors": [str(f) for f in risk_factors if str(f).strip()]
                        or default_risk["risk_factors"],
                    }
        except Exception:
            pass

        return default_risk

    async def forecast_skill_demand(self, current_skills: List[str]) -> List[str]:
        default_skills = ["Generative AI", "Rust", "Distributed Systems"]

        prompt = (
            f"Given a candidate or role with these current skills: {', '.join(current_skills)}. "
            "Recommend 5 high-demand complementary skills for the current market as ONLY a valid JSON object "
            'with key "recommended_skills" containing an array of strings.'
        )
        messages = [
            {
                "role": "system",
                "content": "You are a tech talent market analyst. Respond with valid JSON only.",
            },
            {"role": "user", "content": prompt},
        ]
        try:
            raw_reply = await generate_chat_completion(messages, temperature=0.2, max_tokens=400)
            result = _extract_json_payload(raw_reply)
            if isinstance(result, dict) and isinstance(result.get("recommended_skills"), list):
                skills = [str(skill).strip() for skill in result["recommended_skills"] if str(skill).strip()]
                if skills:
                    return skills
            if isinstance(result, list):
                skills = [str(skill).strip() for skill in result if str(skill).strip()]
                if skills:
                    return skills
        except Exception:
            pass

        return default_skills


insight_engine = RecruiterInsightEngine()
