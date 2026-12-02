from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.connection import Base, get_db
from app.ingestion.connectors import IngestedJob, compute_content_hash, normalize_job_title
from app.ingestion.deduplicator import deduplicate_jobs, upsert_and_expire_jobs
from app.ingestion.location_normalizer import normalize_location
from app.main import app


def _make_sqlite_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return TestingSessionLocal


def test_indian_city_normalization():
    blr = normalize_location("Bangalore, Karnataka, India")
    assert blr.city == "Bengaluru"
    assert blr.country == "India"
    assert blr.is_india_job is True

    ncr = normalize_location("Gurugram / Noida, India")
    assert ncr.city == "Delhi NCR"
    assert ncr.country == "India"
    assert ncr.is_india_job is True

    pune = normalize_location("Pune (Hybrid)")
    assert pune.city == "Pune"
    assert pune.country == "India"
    assert pune.is_india_job is True
    assert pune.remote_type == "hybrid"

    rem_in = normalize_location("Remote - India")
    assert rem_in.city == "Remote"
    assert rem_in.country == "India"
    assert rem_in.is_india_job is True
    assert rem_in.remote_type == "remote"

    # Guard against US state Indiana false positive
    indiana = normalize_location("Indianapolis, IN, United States")
    assert indiana.is_india_job is False
    assert indiana.country == "US"


def test_deduplication_prefers_direct_ats():
    norm_title = normalize_job_title("Senior Backend Engineer")
    ch = compute_content_hash("Rubrik", norm_title, "Bengaluru", "India")

    adzuna_job = IngestedJob(
        external_id="adzuna_in_999",
        source="adzuna_in",
        company_name="Rubrik",
        title="Senior Backend Engineer",
        normalized_title=norm_title,
        location="Bangalore, India",
        city="Bengaluru",
        country="India",
        is_india_job=True,
        remote_type="hybrid",
        department="Engineering",
        description_raw="Backend role",
        description_clean="Backend role",
        required_skills=["python", "go"],
        salary_range="₹35,00,000 - ₹50,00,000 / yr",
        apply_url="https://www.adzuna.in/details/999",
        content_hash=ch,
        posted_at=None,
    )
    greenhouse_job = IngestedJob(
        external_id="greenhouse_rubrik_12345",
        source="greenhouse",
        company_name="Rubrik",
        title="Senior Backend Engineer",
        normalized_title=norm_title,
        location="Bengaluru, India",
        city="Bengaluru",
        country="India",
        is_india_job=True,
        remote_type="hybrid",
        department="Engineering",
        description_raw="Backend role",
        description_clean="Backend role",
        required_skills=["python", "go", "kubernetes"],
        salary_range=None,
        apply_url="https://boards.greenhouse.io/rubrik/jobs/12345",
        content_hash=ch,
        posted_at=None,
    )

    deduped = deduplicate_jobs([adzuna_job, greenhouse_job])
    assert len(deduped) == 1
    assert deduped[0].source == "greenhouse"
    assert deduped[0].apply_url == "https://boards.greenhouse.io/rubrik/jobs/12345"


def test_india_only_and_prioritize_india_filtering():
    SessionLocalTest = _make_sqlite_session()
    db = SessionLocalTest()

    india_job = IngestedJob(
        external_id="greenhouse_groww_1",
        source="greenhouse",
        company_name="Groww",
        title="Backend Engineer",
        normalized_title="backend engineer",
        location="Bangalore, India",
        city="Bengaluru",
        country="India",
        is_india_job=True,
        remote_type="onsite",
        department="Engineering",
        description_raw="Python FastAPI PostgreSQL",
        description_clean="Python FastAPI PostgreSQL",
        required_skills=["python", "fastapi", "postgresql"],
        salary_range=None,
        apply_url="https://boards.greenhouse.io/groww/jobs/1",
        content_hash=compute_content_hash("Groww", "backend engineer", "Bengaluru", "India"),
        posted_at=None,
    )
    us_job = IngestedJob(
        external_id="ashby_linear_2",
        source="ashby",
        company_name="Linear",
        title="Staff Product Engineer",
        normalized_title="staff product engineer",
        location="San Francisco, CA",
        city=None,
        country="US",
        is_india_job=False,
        remote_type="remote",
        department="Engineering",
        description_raw="TypeScript React",
        description_clean="TypeScript React",
        required_skills=["typescript", "react"],
        salary_range="$180K - $240K",
        apply_url="https://jobs.ashbyhq.com/linear/2",
        content_hash=compute_content_hash("Linear", "staff product engineer", None, "US"),
        posted_at=None,
    )

    upsert_and_expire_jobs(db, [us_job, india_job], synced_sources={"greenhouse", "ashby"})

    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)

        # prioritize_india=True puts India job first even though US job was inserted first
        res_all = client.get("/api/v1/jobs?prioritize_india=true")
        assert res_all.status_code == 200
        rows_all = res_all.json()
        assert len(rows_all) == 2
        assert rows_all[0]["is_india_job"] is True
        assert rows_all[0]["city"] == "Bengaluru"

        # india_only=True filters strictly to India jobs
        res_india = client.get("/api/v1/jobs?india_only=true")
        assert res_india.status_code == 200
        rows_india = res_india.json()
        assert len(rows_india) == 1
        assert rows_india[0]["company_name"] == "Groww"

        # city=Bengaluru filter
        res_city = client.get("/api/v1/jobs?city=Bengaluru")
        assert res_city.status_code == 200
        assert len(res_city.json()) == 1
    finally:
        app.dependency_overrides.clear()
        db.close()
