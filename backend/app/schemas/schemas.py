from pydantic import BaseModel, EmailStr
from typing import Optional, List, Any
from app.models.models import RoleEnum
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    name: str

class UserCreate(UserBase):
    password: str
    role: RoleEnum = RoleEnum.CANDIDATE

class UserResponse(UserBase):
    id: int
    role: RoleEnum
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

class JobCreate(JobBase):
    pass

class JobResponse(JobBase):
    id: int
    recruiter_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class MatchResult(BaseModel):
    job_id: int
    resume_id: int
    ats_score: float
    matched_skills: list[str]
    missing_skills: list[str]
    improvement_suggestions: list[str]
