from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.connection import Base
from app.ingestion.connectors import _make_ingested_job
from app.ingestion.deduplicator import upsert_and_expire_jobs
from app.ingestion.location_normalizer import normalize_location
from app.routes.jobs import get_job_sources
from app.worker.job_sync_tasks import _index_job_listings_in_qdrant, save_sync_telemetry


def _make_memory_db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)()


def test_remote_and_india_roles_preserved_in_normalizer():
    india_loc = normalize_location("Bengaluru, India", source="smartrecruiters")
    assert india_loc.is_india_job is True
    assert india_loc.city == "Bengaluru"

    remote_loc = normalize_location("Remote - US/Global", source="workable", remote_hint=True)
    assert remote_loc.remote_type == "remote"

    remotive_loc = normalize_location("Anywhere", source="remotive")
    assert remotive_loc.remote_type == "remote"
    assert remotive_loc.is_india_job is True


def test_hash_gated_reembedding_skips_unchanged_jobs_and_batches_64():
    db = _make_memory_db()
    job1 = _make_ingested_job(
        external_id="greenhouse_acme_1",
        source="greenhouse",
        company_name="Acme",
        title="Backend Engineer",
        raw_location="Bengaluru, India",
        description_raw="Build Python services",
        description_clean="Build Python services",
        apply_url="https://example.com/1",
    )

    # First insert -> should be returned in touched_for_embedding
    touched1, _, metrics1 = upsert_and_expire_jobs(db, [job1], synced_sources=set())
    assert len(touched1) == 1
    assert metrics1["greenhouse"]["inserted"] == 1

    # Second upsert with identical content_hash and description -> skips re-embedding
    touched2, _, metrics2 = upsert_and_expire_jobs(db, [job1], synced_sources=set())
    assert len(touched2) == 0
    assert metrics2["greenhouse"]["updated"] == 1

    # Third upsert with changed title (changes content_hash) -> triggers re-embedding
    job1_changed = _make_ingested_job(
        external_id="greenhouse_acme_1",
        source="greenhouse",
        company_name="Acme",
        title="Senior Backend Engineer",
        raw_location="Bengaluru, India",
        description_raw="Build Python services",
        description_clean="Build Python services",
        apply_url="https://example.com/1",
    )
    touched3, _, _ = upsert_and_expire_jobs(db, [job1_changed], synced_sources=set())
    assert len(touched3) == 1

    # Verify batching in chunks of 64
    fake_rows = [
        SimpleNamespace(
            id=f"id-{i}",
            title=f"Role {i}",
            company_name="Acme",
            city="Bengaluru",
            location="Bengaluru, India",
            country="India",
            required_skills=["python"],
            description_clean="Build systems",
            is_india_job=True,
            remote_type="onsite",
            source="greenhouse",
            is_active=True,
        )
        for i in range(70)
    ]
    mock_model = MagicMock()
    mock_model.encode.side_effect = lambda texts: [[0.1] * 384 for _ in texts]
    mock_qdrant = MagicMock()
    mock_qdrant.client = MagicMock()
    mock_qdrant.upsert_job_embeddings_batch.side_effect = lambda batch: len(batch)

    with (
        patch("app.worker.job_sync_tasks.get_model", return_value=mock_model),
        patch("app.worker.job_sync_tasks.qdrant_db", mock_qdrant),
    ):
        indexed = _index_job_listings_in_qdrant(fake_rows, batch_size=64)

    assert indexed == 70
    assert mock_model.encode.call_count == 2
    assert mock_qdrant.upsert_job_embeddings_batch.call_count == 2


def test_jobs_sources_endpoint_returns_per_source_stats():
    db = _make_memory_db()
    sr_job = _make_ingested_job(
        external_id="smartrecruiters_swiggy_1",
        source="smartrecruiters",
        company_name="Swiggy",
        title="SDE II",
        raw_location="Bengaluru, India",
        description_raw="Backend systems",
        description_clean="Backend systems",
        apply_url="https://jobs.smartrecruiters.com/swiggy/1",
    )
    upsert_and_expire_jobs(db, [sr_job], synced_sources=set())

    save_sync_telemetry(
        db,
        {
            "smartrecruiters": {
                "fetched": 1,
                "inserted": 1,
                "updated": 0,
                "expired": 0,
                "india_count": 1,
                "errors": [],
                "duration_ms": 420,
                "last_synced_at": "2026-12-02T14:00:00+00:00",
            }
        },
    )

    res = get_job_sources(db=db)
    assert res["total_jobs"] == 1
    assert res["india_jobs_count"] == 1
    assert res["counts"]["smartrecruiters"] == 1
    assert "sources" in res
    sr_stats = res["sources"]["smartrecruiters"]
    assert sr_stats["active_count"] == 1
    assert sr_stats["india_count"] == 1
    assert sr_stats["fetched"] == 1
    assert sr_stats["inserted"] == 1
    assert sr_stats["duration_ms"] == 420
    assert sr_stats["last_synced_at"] == "2026-12-02T14:00:00+00:00"
