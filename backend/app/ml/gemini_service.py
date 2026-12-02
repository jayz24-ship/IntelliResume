import asyncio
import json
import os
from typing import Any, Dict, List

import httpx
from app.config.settings import settings

try:
    from google import genai
    from google.genai import types

    HAS_GOOGLE_GENAI = True
except ImportError:
    genai = None
    types = None
    HAS_GOOGLE_GENAI = False


FALLBACK_GEMINI_MODELS = ("gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.7-flash")
MODEL_REQUEST_TIMEOUT_SECONDS = 12.0


class GeminiService:
    """Wrapper around Google Gemini API using google-genai SDK with fast fallback and httpx REST fallback."""

    def __init__(self):
        self.model = settings.GEMINI_MODEL or os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
        self.base_url = "https://generativelanguage.googleapis.com/v1beta/models"

    @property
    def api_key(self) -> str | None:
        key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY")
        if not key or key.strip() in {"", "your_gemini_api_key", "your_gemini_key"}:
            return None
        return key.strip()

    def _candidate_models(self) -> List[str]:
        return list(dict.fromkeys([self.model, *FALLBACK_GEMINI_MODELS]))

    @staticmethod
    def _is_retryable_error(exc: Exception) -> bool:
        if isinstance(exc, (asyncio.TimeoutError, TimeoutError, httpx.TimeoutException)):
            return True
        msg = str(exc).lower()
        return any(code in msg for code in ("503", "429", "404", "unavailable", "high demand", "not_found"))

    async def _generate_with_model(
        self,
        model_name: str,
        prompt: str,
        system_instruction: str | None = None,
        json_mode: bool = False,
    ) -> str:
        api_key = self.api_key
        if not api_key:
            raise ValueError("GEMINI_API_KEY is not configured.")

        if HAS_GOOGLE_GENAI:
            http_opts = types.HttpOptions(timeout=int(MODEL_REQUEST_TIMEOUT_SECONDS * 1000))
            client = genai.Client(api_key=api_key, http_options=http_opts)
            config_kwargs: Dict[str, Any] = {}
            if system_instruction:
                config_kwargs["system_instruction"] = system_instruction
            if json_mode:
                config_kwargs["response_mime_type"] = "application/json"
            config = types.GenerateContentConfig(**config_kwargs) if config_kwargs else None
            response = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=config,
                ),
                timeout=MODEL_REQUEST_TIMEOUT_SECONDS,
            )
            return response.text or ""

        payload: Dict[str, Any] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}]
        }
        if json_mode:
            payload["generationConfig"] = {"responseMimeType": "application/json"}
        if system_instruction:
            payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

        url = f"{self.base_url}/{model_name}:generateContent"
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                params={"key": api_key},
                json=payload,
                timeout=MODEL_REQUEST_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            data = response.json()
            candidates = data.get("candidates", [])
            if not candidates:
                return ""
            parts = candidates[0].get("content", {}).get("parts", [])
            return "".join(part.get("text", "") for part in parts)

    async def generate_text(self, prompt: str, system_instruction: str | None = None) -> str:
        last_exc: Exception | None = None
        for model_name in self._candidate_models():
            try:
                return await self._generate_with_model(
                    model_name=model_name,
                    prompt=prompt,
                    system_instruction=system_instruction,
                    json_mode=False,
                )
            except Exception as exc:
                last_exc = exc
                if not self._is_retryable_error(exc):
                    raise
        if last_exc:
            raise last_exc
        return ""

    async def generate_json(
        self, prompt: str, system_instruction: str | None = None
    ) -> Dict[str, Any] | List[Any]:
        last_exc: Exception | None = None
        for model_name in self._candidate_models():
            try:
                raw_text = await self._generate_with_model(
                    model_name=model_name,
                    prompt=prompt,
                    system_instruction=system_instruction,
                    json_mode=True,
                )
                return json.loads(raw_text or "{}")
            except Exception as exc:
                last_exc = exc
                if not self._is_retryable_error(exc):
                    raise
        if last_exc:
            raise last_exc
        return {}

    async def generate_feedback(self, resume_text: str) -> Dict[str, Any]:
        if not self.api_key:
            return {"feedback": "Gemini API Key not set. Mock feedback generated."}

        prompt = (
            "Analyze the following resume and provide ATS optimization tips, "
            "grammar improvement, formatting suggestions, and skill recommendations. "
            "Output a JSON object.\n\n"
            f"RESUME:\n{resume_text}"
        )

        try:
            result = await self.generate_json(
                prompt,
                system_instruction="You are an expert AI Resume Analyst.",
            )
            return result if isinstance(result, dict) else {"feedback": result}
        except Exception as e:
            return {"error": str(e), "feedback": "Failed to generate AI feedback."}

    async def generate_interview_questions(self, role: str, skills: List[str]) -> List[str]:
        if not self.api_key:
            return [
                "Tell me about your experience.",
                "What are your strengths?",
                "Where do you see yourself in 5 years?",
            ]

        prompt = (
            f"Generate 5 interview questions for a {role} who claims the following skills: "
            f"{', '.join(skills)}. Include technical and behavioral questions. "
            "Return a JSON array of question strings."
        )

        try:
            result = await self.generate_json(
                prompt,
                system_instruction="You are an expert Technical Interviewer.",
            )
            if isinstance(result, list):
                return [str(item) for item in result]
            if isinstance(result, dict) and isinstance(result.get("questions"), list):
                return [str(item) for item in result["questions"]]
            return []
        except Exception:
            return []


gemini_service = GeminiService()
