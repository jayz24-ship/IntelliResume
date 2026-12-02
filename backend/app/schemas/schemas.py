from datetime import datetime
from typing import Any, Dict, List, Optional, Union
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field
from app.models.models import RoleEnum


class UserBase(BaseModel):
    email: EmailStr
    name: str


class UserCreate(UserBase):
    password: str
    role: RoleEnum = RoleEnum.CANDIDATE


class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    headline: Optional[str] = None
    location: Optional[str] = None
    years_experience: Optional[int] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    work_mode: Optional[str] = None


class UserResponse(UserBase):
    id: int
    role: RoleEnum
    headline: Optional[str] = None
    location: Optional[str] = None
    years_experience: Optional[int] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    work_mode: Optional[str] = "Remote"
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[RoleEnum] = None


class ResumeBase(BaseModel):
    filename: str
    raw_text: str
    extracted_skills: Optional[str] = None
    education: Optional[str] = None
    experience: Optional[str] = None


class ResumeResponse(ResumeBase):
    id: int
    user_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class JobBase(BaseModel):
    title: str
    description: str
    required_skills: Optional[str] = None
    company_name: Optional[str] = None
    location: Optional[str] = None
    is_remote: bool = False
    employment_type: Optional[str] = None
    department: Optional[str] = None
    salary_text: Optional[str] = None
    source_provider: Optional[str] = "recruiter"
    apply_url: Optional[str] = None


class JobCreate(JobBase):
    pass


class JobListingResponse(BaseModel):
    id: Union[UUID, str]
    external_id: str
    source: str
    company_name: str
    title: str
    normalized_title: str
    location: str
    city: Optional[str] = None
    country: str
    is_india_job: bool
    remote_type: str
    department: Optional[str] = None
    description_clean: str
    required_skills: List[str] = Field(default_factory=list)
    salary_range: Optional[str] = None
    apply_url: str
    is_active: bool = True
    posted_at: Optional[datetime] = None
    last_seen_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class MatchedJobItem(BaseModel):
    id: Union[UUID, str]
    external_id: str
    source: str
    company_name: str
    title: str
    location: str
    city: Optional[str] = None
    country: str
    is_india_job: bool
    remote_type: str
    department: Optional[str] = None
    salary_range: Optional[str] = None
    apply_url: str
    description_clean: str
    posted_at: Optional[datetime] = None
    match_score: float
    vector_score: float
    matched_skills: List[str]
    missing_skills: List[str]
    fit_summary: Optional[str] = None


class MatchedJobsResponse(BaseModel):
    has_resume: bool
    resume_id: Optional[int] = None
    resume_filename: Optional[str] = None
    resume_skills: List[str] = []
    matches: List[MatchedJobItem] = []


class MatchResumeRequest(BaseModel):
    resume_id: Optional[int] = None
    india_only: Optional[bool] = None
    city: Optional[str] = None
    remote_only: bool = False
    limit: int = 25


class JobSyncTriggerResponse(BaseModel):
    mode: str
    task_id: Optional[str] = None
    fetched: int = 0
    india_jobs_count: int = 0
    inserted: int = 0
    updated: int = 0
    expired: int = 0
    indexed: int = 0
    metrics: Dict[str, Dict[str, int]] = Field(default_factory=dict)
    errors: List[str] = Field(default_factory=list)


class ChatTurn(BaseModel):
    role: str
    content: str


class CareerAssistantRequest(BaseModel):
    message: str
    history: List[ChatTurn] = []
    selected_job_id: Optional[Union[str, int]] = None


class CareerAssistantResponse(BaseModel):
    response: str
    selected_job_id: Optional[str] = None
    selected_job_title: Optional[str] = None
    selected_job_company: Optional[str] = None


class MatchResult(BaseModel):
    job_id: int
    resume_id: int
    ats_score: float
    matched_skills: list[str]
    missing_skills: list[str]
    improvement_suggestions: list[str]
