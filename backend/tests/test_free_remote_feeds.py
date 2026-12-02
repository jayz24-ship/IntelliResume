import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import httpx

from app.ingestion.free_remote_feeds import fetch_jobicy_jobs, fetch_remoteok_jobs


def test_remoteok_skips_metadata_element_and_normalizes():
    req = httpx.Request("GET", "https://remoteok.com/api")
    payload = [
        {"legal": "RemoteOK API terms", "last_updated": 1700000000},
        {
            "id": "9901",
            "slug": "remote-senior-python-engineer",
            "position": "Senior Python Engineer",
            "company": "GlobalTech",
            "location": "Worldwide",
            "tags": ["python", "fastapi", "postgresql"],
            "salary_min": 90000,
            "salary_max": 130000,
            "description": "<p>Build scalable APIs remotely from anywhere.</p>",
            "date": "2026-12-01T10:00:00+00:00",
            "apply_url": "https://remoteok.com/remote-jobs/9901",
        },
    ]

    mock_client = MagicMock()
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    mock_client.get = AsyncMock(return_value=httpx.Response(200, json=payload, request=req))

    with patch("app.ingestion.free_remote_feeds.httpx.AsyncClient", return_value=mock_client):
        jobs, errors, clean = asyncio.run(fetch_remoteok_jobs(limit=25))

    assert errors == []
    assert clean == {"remoteok"}
    assert len(jobs) == 1
    job = jobs[0]
    assert job.source == "remoteok"
    assert job.external_id == "remoteok_9901"
    assert job.title == "Senior Python Engineer"
    assert job.company_name == "GlobalTech"
    assert job.remote_type == "remote"
    assert job.is_india_job is True
    assert job.salary_range == "$90,000 - $130,000 / yr"
    assert "python" in job.required_skills


def test_jobicy_normalizes_and_tags_india_apac_remote():
    req = httpx.Request("GET", "https://jobicy.com/api/v2/remote-jobs")
    payload = {
        "jobs": [
            {
                "id": 5521,
                "jobTitle": "Full Stack React &amp; Node Developer",
                "companyName": "APAC Cloud",
                "jobGeo": "APAC, India",
                "jobIndustry": ["Software Engineering"],
                "jobType": ["full-time"],
                "annualSalaryMin": "60000",
                "annualSalaryMax": "85000",
                "salaryCurrency": "USD",
                "jobDescription": "<p>Work with React, TypeScript, and Node.js across APAC.</p>",
                "pubDate": "2026-12-01 09:30:00",
                "url": "https://jobicy.com/jobs/5521",
            }
        ]
    }

    mock_client = MagicMock()
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    mock_client.get = AsyncMock(return_value=httpx.Response(200, json=payload, request=req))

    with patch("app.ingestion.free_remote_feeds.httpx.AsyncClient", return_value=mock_client):
        jobs, errors, clean = asyncio.run(fetch_jobicy_jobs(limit=50))

    assert errors == []
    assert clean == {"jobicy"}
    assert len(jobs) == 1
    job = jobs[0]
    assert job.source == "jobicy"
    assert job.external_id == "jobicy_5521"
    assert job.title == "Full Stack React & Node Developer"
    assert job.remote_type == "remote"
    assert job.is_india_job is True
    assert job.department == "Software Engineering"
    assert job.salary_range == "$60,000 - $85,000 / yr"
    assert job.apply_url == "https://jobicy.com/jobs/5521"
