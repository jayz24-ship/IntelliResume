import asyncio
from unittest.mock import AsyncMock, MagicMock

import httpx

from app.ingestion.config_companies import CompanySeed
from app.ingestion.smartrecruiters import fetch_smartrecruiters_company
from app.ingestion.workable import fetch_workable_company


def test_smartrecruiters_connector_pagination_and_normalization():
    req = httpx.Request("GET", "https://api.smartrecruiters.com/v1/companies/bosch/postings")
    list_payload = {
        "totalFound": 1,
        "content": [
            {
                "id": "sr-123",
                "name": "Senior Python Backend Engineer",
                "location": {"city": "Bengaluru", "region": "KA", "country": "in", "remote": False},
                "department": {"label": "Engineering"},
                "releasedDate": "2026-12-01T08:00:00Z",
            }
        ],
    }
    detail_payload = {
        "jobAd": {
            "sections": {
                "jobDescription": {"text": "<p>Build distributed Python and FastAPI services.</p>"},
                "qualifications": {"text": "<ul><li>PostgreSQL, Docker, Kubernetes</li></ul>"},
            }
        }
    }

    async def mock_get(url, **kwargs):
        if "/postings/sr-123" in url:
            return httpx.Response(200, json=detail_payload, request=req)
        return httpx.Response(200, json=list_payload, request=req)

    mock_client = MagicMock()
    mock_client.get = AsyncMock(side_effect=mock_get)

    seed = CompanySeed("smartrecruiters", "bosch", "Bosch", india_focus=True)
    jobs = asyncio.run(fetch_smartrecruiters_company(mock_client, seed, limit=10))

    assert len(jobs) == 1
    job = jobs[0]
    assert job.source == "smartrecruiters"
    assert job.external_id == "smartrecruiters_bosch_sr-123"
    assert job.is_india_job is True
    assert job.city == "Bengaluru"
    assert job.country == "India"
    assert job.department == "Engineering"
    assert job.apply_url == "https://jobs.smartrecruiters.com/bosch/sr-123"
    assert "python" in job.required_skills


def test_workable_connector_mapping_and_normalization():
    req = httpx.Request("GET", "https://apply.workable.com/api/v1/widget/accounts/acme")
    payload = {
        "name": "Acme Tech",
        "jobs": [
            {
                "title": "Full Stack Engineer",
                "shortcode": "WK42",
                "department": "Product Engineering",
                "city": "Pune",
                "state": "MH",
                "country": "India",
                "telecommuting": True,
                "published_on": "2026-11-28",
                "url": "https://apply.workable.com/acme/j/WK42/",
            }
        ],
    }

    mock_client = MagicMock()
    mock_client.get = AsyncMock(return_value=httpx.Response(200, json=payload, request=req))

    seed = CompanySeed("workable", "acme", "Acme", india_focus=True)
    jobs = asyncio.run(fetch_workable_company(mock_client, seed, limit=10))

    assert len(jobs) == 1
    job = jobs[0]
    assert job.source == "workable"
    assert job.external_id == "workable_acme_WK42"
    assert job.company_name == "Acme Tech"
    assert job.is_india_job is True
    assert job.city == "Pune"
    assert job.remote_type == "remote"
    assert job.apply_url == "https://apply.workable.com/acme/j/WK42/"
