import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import openai

from app.ai import llm_client
from app.ai.insights import _extract_json_payload, insight_engine


def test_generate_chat_completion_success():
    mock_message = SimpleNamespace(content="Here is your tailored **ATS summary**.")
    mock_choice = SimpleNamespace(message=mock_message)
    mock_response = SimpleNamespace(choices=[mock_choice])

    mock_create = AsyncMock(return_value=mock_response)
    mock_client_instance = MagicMock()
    mock_client_instance.chat.completions.create = mock_create

    with (
        patch.object(llm_client, "_get_openrouter_api_key", return_value="sk-or-test-key"),
        patch.object(llm_client, "AsyncOpenAI", return_value=mock_client_instance) as mock_cls,
    ):
        result = asyncio.run(
            llm_client.generate_chat_completion(
                [{"role": "user", "content": "Review my resume"}],
                temperature=0.3,
                max_tokens=500,
            )
        )

    assert result == "Here is your tailored **ATS summary**."
    mock_cls.assert_called_once()
    cls_kwargs = mock_cls.call_args.kwargs
    assert cls_kwargs["base_url"] == "https://openrouter.ai/api/v1"
    assert cls_kwargs["max_retries"] == 1
    assert "HTTP-Referer" in cls_kwargs["default_headers"]
    assert "X-OpenRouter-Title" in cls_kwargs["default_headers"]

    create_kwargs = mock_create.call_args.kwargs
    assert create_kwargs["extra_body"] == {"models": llm_client.DEFAULT_OPENROUTER_FALLBACK_MODELS}


def test_safe_json_parsing_with_markdown_fences():
    fenced = 'Sure! Here is the analysis:\n```json\n{"risk_level": "Low", "risk_factors": ["Strong tenure"]}\n```\nHope this helps!'
    parsed = _extract_json_payload(fenced)
    assert parsed == {"risk_level": "Low", "risk_factors": ["Strong tenure"]}

    mock_response = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=fenced))]
    )
    mock_create = AsyncMock(return_value=mock_response)
    mock_client_instance = MagicMock()
    mock_client_instance.chat.completions.create = mock_create

    with (
        patch.object(llm_client, "_get_openrouter_api_key", return_value="sk-or-test-key"),
        patch.object(llm_client, "AsyncOpenAI", return_value=mock_client_instance),
    ):
        risk = asyncio.run(insight_engine.assess_hiring_risk("Python developer", "Backend role"))

    assert risk == {"risk_level": "Low", "risk_factors": ["Strong tenure"]}


def test_rate_limit_429_graceful_handling():
    req = httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions")
    resp = httpx.Response(429, request=req)
    rate_limit_err = openai.RateLimitError("Rate limit exceeded", response=resp, body=None)

    mock_create = AsyncMock(side_effect=rate_limit_err)
    mock_client_instance = MagicMock()
    mock_client_instance.chat.completions.create = mock_create

    with (
        patch.object(llm_client, "_get_openrouter_api_key", return_value="sk-or-test-key"),
        patch.object(llm_client, "AsyncOpenAI", return_value=mock_client_instance),
    ):
        result = asyncio.run(
            llm_client.generate_chat_completion([{"role": "user", "content": "Hello"}])
        )

    assert "rate-limited" in result.lower()
    assert "429" in result
