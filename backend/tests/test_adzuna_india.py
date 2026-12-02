import asyncio
import logging
from unittest.mock import AsyncMock, MagicMock, patch

import httpx

from app.ingestion import adzuna_india


def test_adzuna_skips_gracefully_when_credentials_unset(caplog):
    with (
        patch.object(adzuna_india.settings, "ADZUNA_APP_ID", None),
        patch.object(adzuna_india.settings, "ADZUNA_APP_KEY", None),
        patch.dict("os.environ", {"ADZUNA_APP_ID": "", "ADZUNA_APP_KEY": ""}, clear=False),
        caplog.at_level(logging.INFO),
    ):
        jobs, errors = asyncio.run(adzuna_india.fetch_adzuna_india_jobs())

    assert jobs == []
    assert errors == []
    assert any("skipped" in rec.message.lower() for rec in caplog.records)


def test_adzuna_query_dimensions_and_slot_partitioning():
    assert len(adzuna_india.TARGET_CITIES) == 7
    assert len(adzuna_india.TARGET_KEYWORDS) == 16

    all_slices = adzuna_india.build_query_slices()
    assert len(all_slices) == 7 * 16

    slot0 = adzuna_india.select_run_slices(all_slices, slices_per_run=16, slot_index=0)
    slot1 = adzuna_india.select_run_slices(all_slices, slices_per_run=16, slot_index=1)
    assert len(slot0) == 16
    assert len(slot1) == 16
    assert set(slot0).isdisjoint(set(slot1))


def test_adzuna_pagination_normalization_and_429_early_stop():
    req = httpx.Request("GET", "https://api.adzuna.com/v1/api/jobs/in/search/1")

    page1_payload = {
        "results": [
            {
                "id": "101",
                "title": "Backend Python Developer",
                "description": "<p>Build FastAPI and PostgreSQL microservices in Bengaluru.</p>",
                "company": {"display_name": "Acme India"},
                "location": {"display_name": "Bengaluru, Karnataka"},
                "category": {"label": "IT Jobs"},
                "redirect_url": "https://adzuna.in/job/101",
                "salary_min": 1800000,
                "salary_max": 2800000,
                "created": "2026-12-01T10:00:00Z",
            },
            {
                # Duplicate content_hash or external_id check
                "id": "101",
                "title": "Backend Python Developer",
                "description": "<p>Build FastAPI and PostgreSQL microservices in Bengaluru.</p>",
                "company": {"display_name": "Acme India"},
                "location": {"display_name": "Bengaluru, Karnataka"},
                "redirect_url": "https://adzuna.in/job/101",
            },
        ]
    }
    resp_ok = httpx.Response(200, json=page1_payload, request=req)
    resp_429 = httpx.Response(429, request=req)

    # First slice page 1 -> 200 (2 results < 50 so stops paginating slice 1),
    # Second slice page 1 -> 429 (stops entire run immediately!)
    mock_get = AsyncMock(side_effect=[resp_ok, resp_429, resp_ok])
    mock_client = MagicMock()
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    mock_client.get = mock_get

    with (
        patch.object(adzuna_india.settings, "ADZUNA_APP_ID", "test-id"),
        patch.object(adzuna_india.settings, "ADZUNA_APP_KEY", "test-key"),
        patch.object(adzuna_india.httpx, "AsyncClient", return_value=mock_client),
    ):
        jobs, errors = asyncio.run(
            adzuna_india.fetch_adzuna_india_jobs(
                results_per_query=50,
                pages=5,
                slices_per_run=4,
                request_delay_sec=0.0,
                slot_index=0,
            )
        )

    # Stopped after 2nd request (429), did not make 3rd or 4th slice calls
    assert mock_get.call_count == 2
    assert len(jobs) == 1
    assert jobs[0].source == "adzuna_in"
    assert jobs[0].is_india_job is True
    assert jobs[0].city == "Bengaluru"
    assert jobs[0].salary_range == "₹1,800,000 - ₹2,800,000 / yr"
    assert any("429" in err for err in errors)
