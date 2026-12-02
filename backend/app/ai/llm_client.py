import logging
import os
from typing import Any, AsyncIterator

import openai
from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

DEFAULT_OPENROUTER_MODEL = "openrouter/free"
DEFAULT_OPENROUTER_FALLBACK_MODELS = [
    "openrouter/free",
    "nvidia/nemotron-3.5-lightning:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
]
DEFAULT_OPENROUTER_SITE_URL = "http://localhost:5173"
DEFAULT_OPENROUTER_APP_NAME = "IntelliResume"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"


def _parse_fallback_models(raw: str | list[str] | None) -> list[str]:
    if isinstance(raw, list):
        models = [str(m).strip() for m in raw if str(m).strip()]
        return models or list(DEFAULT_OPENROUTER_FALLBACK_MODELS)
    if isinstance(raw, str) and raw.strip():
        models = [m.strip() for m in raw.split(",") if m.strip()]
        return models or list(DEFAULT_OPENROUTER_FALLBACK_MODELS)
    return list(DEFAULT_OPENROUTER_FALLBACK_MODELS)


def _get_setting(name: str, default: Any = None) -> Any:
    """Read configuration from app settings (if defined) or environment variables."""
    try:
        from app.config.settings import settings

        val = getattr(settings, name, None)
        if val not in (None, ""):
            return val
    except Exception:
        pass
    env_val = os.getenv(name)
    if env_val not in (None, ""):
        return env_val
    return default


def _get_openrouter_api_key() -> str | None:
    key = _get_setting("OPENROUTER_API_KEY")
    if not key or not str(key).strip():
        return None
    return str(key).strip()


def _get_openrouter_model() -> str:
    return str(_get_setting("OPENROUTER_MODEL", DEFAULT_OPENROUTER_MODEL)).strip() or DEFAULT_OPENROUTER_MODEL


def _get_fallback_models() -> list[str]:
    raw = _get_setting("OPENROUTER_FALLBACK_MODELS", DEFAULT_OPENROUTER_FALLBACK_MODELS)
    return _parse_fallback_models(raw)


def _build_client(api_key: str) -> AsyncOpenAI:
    site_url = str(_get_setting("OPENROUTER_SITE_URL", DEFAULT_OPENROUTER_SITE_URL)).strip() or DEFAULT_OPENROUTER_SITE_URL
    app_name = str(_get_setting("OPENROUTER_APP_NAME", DEFAULT_OPENROUTER_APP_NAME)).strip() or DEFAULT_OPENROUTER_APP_NAME
    return AsyncOpenAI(
        base_url=OPENROUTER_BASE_URL,
        api_key=api_key,
        max_retries=1,
        default_headers={
            "HTTP-Referer": site_url,
            "X-OpenRouter-Title": app_name,
        },
    )


async def generate_chat_completion(
    messages: list[dict],
    temperature: float = 0.4,
    max_tokens: int = 900,
) -> str:
    """Generate a chat completion via OpenRouter using AsyncOpenAI with fallback models."""
    api_key = _get_openrouter_api_key()
    if not api_key:
        logger.warning("OPENROUTER_API_KEY is missing or empty.")
        return (
            "OpenRouter LLM is not configured. Please set OPENROUTER_API_KEY in your "
            "backend environment (.env) to enable AI responses."
        )

    model = _get_openrouter_model()
    fallback_models = _get_fallback_models()
    client = _build_client(api_key)

    try:
        response = await client.chat.completions.create(
            model=model,
            messages=messages,  # type: ignore[arg-type]
            temperature=temperature,
            max_tokens=max_tokens,
            extra_body={"models": fallback_models},
        )
        content = response.choices[0].message.content if response.choices else ""
        return content or ""
    except openai.RateLimitError as exc:
        logger.warning("OpenRouter rate limit (429): %s", exc)
        return (
            "The AI service is currently rate-limited (429). Please wait a moment and try again."
        )
    except openai.APIStatusError as exc:
        logger.warning("OpenRouter API status error (%s): %s", exc.status_code, exc)
        if exc.status_code == 503:
            return (
                "The AI service is temporarily unavailable (503). Please try again shortly."
            )
        return (
            f"The AI service returned an error ({exc.status_code}). Please try again shortly."
        )
    except openai.APIConnectionError as exc:
        logger.warning("OpenRouter connection error: %s", exc)
        return "Unable to reach the AI service right now. Please check your connection and try again."
    except Exception as exc:
        logger.exception("Unexpected OpenRouter error: %s", exc)
        return "An unexpected error occurred while contacting the AI service. Please try again."


async def stream_chat_completion(
    messages: list[dict],
    temperature: float = 0.4,
    max_tokens: int = 900,
) -> AsyncIterator[str]:
    """Stream chat completion chunks via OpenRouter using AsyncOpenAI with fallback models."""
    api_key = _get_openrouter_api_key()
    if not api_key:
        logger.warning("OPENROUTER_API_KEY is missing or empty.")
        yield (
            "OpenRouter LLM is not configured. Please set OPENROUTER_API_KEY in your "
            "backend environment (.env) to enable AI responses."
        )
        return

    model = _get_openrouter_model()
    fallback_models = _get_fallback_models()
    client = _build_client(api_key)

    try:
        stream = await client.chat.completions.create(
            model=model,
            messages=messages,  # type: ignore[arg-type]
            temperature=temperature,
            max_tokens=max_tokens,
            stream=True,
            extra_body={"models": fallback_models},
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                yield delta
    except openai.RateLimitError as exc:
        logger.warning("OpenRouter rate limit (429) during stream: %s", exc)
        yield "The AI service is currently rate-limited (429). Please wait a moment and try again."
    except openai.APIStatusError as exc:
        logger.warning("OpenRouter API status error (%s) during stream: %s", exc.status_code, exc)
        if exc.status_code == 503:
            yield "The AI service is temporarily unavailable (503). Please try again shortly."
        else:
            yield f"The AI service returned an error ({exc.status_code}). Please try again shortly."
    except openai.APIConnectionError as exc:
        logger.warning("OpenRouter connection error during stream: %s", exc)
        yield "Unable to reach the AI service right now. Please check your connection and try again."
    except Exception as exc:
        logger.exception("Unexpected OpenRouter error during stream: %s", exc)
        yield "An unexpected error occurred while contacting the AI service. Please try again."
