from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config.settings import settings

database_url = settings.sqlalchemy_database_url

engine_kwargs = {}
if not database_url.startswith("sqlite"):
    # NeonDB serverless PostgreSQL closes idle connections when compute scales to zero;
    # pool_pre_ping and pool_recycle keep pooled connections healthy.
    engine_kwargs = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
        "pool_size": 5,
        "max_overflow": 10,
    }

engine = create_engine(database_url, **engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def ensure_schema_updates() -> None:
    """Apply idempotent column/index additions to existing tables (NeonDB/PostgreSQL)."""
    if database_url.startswith("sqlite"):
        return

    statements = [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS headline VARCHAR",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS location VARCHAR",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS years_experience INTEGER",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS github_url VARCHAR",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS work_mode VARCHAR DEFAULT 'Remote'",
        "ALTER TABLE jobs ALTER COLUMN recruiter_id DROP NOT NULL",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS company_name VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS location VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS is_remote BOOLEAN DEFAULT FALSE",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS employment_type VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS department VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_text VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS source_provider VARCHAR DEFAULT 'recruiter'",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS source_slug VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS external_id VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS apply_url VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS content_hash VARCHAR",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE",
        "ALTER TABLE jobs ADD COLUMN IF NOT EXISTS posted_at TIMESTAMPTZ",
        "CREATE UNIQUE INDEX IF NOT EXISTS ix_jobs_content_hash ON jobs (content_hash)",
        "CREATE INDEX IF NOT EXISTS ix_jobs_source_provider ON jobs (source_provider)",
        "CREATE INDEX IF NOT EXISTS ix_job_listings_is_india_active ON job_listings (is_india_job, is_active)",
        "CREATE INDEX IF NOT EXISTS ix_job_listings_city_active ON job_listings (city, is_active)",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            conn.execute(text(stmt))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
