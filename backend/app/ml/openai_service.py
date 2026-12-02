"""Deprecated module retained only for backwards-compatible imports. Use app.ml.gemini_service instead."""

from app.ml.gemini_service import GeminiService, gemini_service

openai_service = gemini_service

__all__ = ["GeminiService", "gemini_service", "openai_service"]
