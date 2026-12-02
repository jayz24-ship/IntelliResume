import enum
import uuid
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Enum as SQLEnum,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.connection import Base


class RoleEnum(str, enum.Enum):
    CANDIDATE = "candidate"
    RECRUITER = "recruiter"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    name = Column(String, nullable=False)
    role = Column(SQLEnum(RoleEnum), default=RoleEnum.CANDIDATE)
    headline = Column(String, nullable=True)
    location = Column(String, nullable=True)
    years_experience = Column(Integer, nullable=True)
    linkedin_url = Column(String, nullable=True)
    github_url = Column(String, nullable=True)
    work_mode = Column(String, nullable=True, default="Remote")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    resumes = relationship("Resume", back_populates="owner", cascade="all, delete-orphan")
    jobs = relationship("Job", back_populates="recruiter", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="user", cascade="all, delete-orphan")


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String, nullable=False)
    raw_text = Column(Text, nullable=False)
    extracted_skills = Column(Text)  # Stored as JSON string
    education = Column(Text)  # Stored as JSON string
    experience = Column(Text)  # Stored as JSON string
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    owner = relationship("User", back_populates="resumes")
    matches = relationship("Match", back_populates="resume", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="resume", cascade="all, delete-orphan")


class JobListing(Base):
    """Canonical job listing table supporting India-centric normalization and cross-source deduplication."""

    __tablename__ = "job_listings"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    external_id = Column(String, unique=True, index=True, nullable=False)
    source = Column(String, index=True, nullable=False)
    company_name = Column(String, index=True, nullable=False)
    title = Column(String, index=True, nullable=False)
    normalized_title = Column(String, nullable=False)
    location = Column(String, index=True, nullable=False)
    city = Column(String, nullable=True, index=True)
    country = Column(String, index=True, nullable=False, default="Global / Remote")
    is_india_job = Column(Boolean, default=False, index=True, nullable=False)
    remote_type = Column(String, default="unspecified", nullable=False)
    department = Column(String, nullable=True)
    description_raw = Column(Text, nullable=False)
    description_clean = Column(Text, nullable=False)
    required_skills = Column(
        JSON().with_variant(JSONB(), "postgresql"),
        default=list,
        nullable=False,
    )
    salary_range = Column(String, nullable=True)
    apply_url = Column(String, nullable=False)
    is_active = Column(Boolean, default=True, index=True, nullable=False)
    content_hash = Column(String, index=True, nullable=False)
    posted_at = Column(DateTime(timezone=True), nullable=True)
    last_seen_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class Job(Base):
    """Legacy job model kept for recruiter-created jobs and existing Match/Application foreign keys."""

    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    recruiter_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    title = Column(String, nullable=False, index=True)
    company_name = Column(String, nullable=True, index=True)
    location = Column(String, nullable=True)
    is_remote = Column(Boolean, default=False)
    employment_type = Column(String, nullable=True)
    department = Column(String, nullable=True)
    salary_text = Column(String, nullable=True)
    description = Column(Text, nullable=False)
    required_skills = Column(Text)  # Stored as JSON string
    source_provider = Column(String, nullable=True, index=True, default="recruiter")
    source_slug = Column(String, nullable=True)
    external_id = Column(String, nullable=True)
    apply_url = Column(String, nullable=True)
    content_hash = Column(String, unique=True, index=True, nullable=True)
    is_active = Column(Boolean, default=True)
    posted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    recruiter = relationship("User", back_populates="jobs")
    matches = relationship("Match", back_populates="job", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)
    resume_id = Column(Integer, ForeignKey("resumes.id"), nullable=False)
    status = Column(String, default="applied")  # applied, short_listed, rejected
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="applications")
    job = relationship("Job", back_populates="applications")
    resume = relationship("Resume", back_populates="applications")


class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True)
    resume_id = Column(Integer, ForeignKey("resumes.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)
    ats_score = Column(Float, nullable=False)
    matched_skills = Column(Text)  # Stored as JSON string
    missing_skills = Column(Text)  # Stored as JSON string
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    resume = relationship("Resume", back_populates="matches")
    job = relationship("Job", back_populates="matches")
