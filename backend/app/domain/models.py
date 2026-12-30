from datetime import datetime, timezone
from enum import Enum
from uuid import UUID, uuid4

from pydantic import BaseModel, Field


class JobStatus(str, Enum):
    DRAFT = "draft"
    OPEN = "open"
    PAUSED = "paused"
    CLOSED = "closed"


class CandidateStage(str, Enum):
    NEW = "new"
    SCREENING = "screening"
    SHORTLISTED = "shortlisted"
    INTERVIEW = "interview"
    HIRED = "hired"
    WITHDRAWN = "withdrawn"


class JobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    department: str = Field(default="Engineering", max_length=120)
    description: str = Field(default="", max_length=20_000)
    required_skills: list[str] = Field(default_factory=list)


class Job(JobCreate):
    id: UUID = Field(default_factory=uuid4)
    status: JobStatus = JobStatus.DRAFT
    candidate_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CandidateCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    resume_filename: str | None = None
    resume_hash: str | None = None
    headline: str = Field(default="", max_length=240)
    skills: list[str] = Field(default_factory=list)
    years_experience: float = Field(default=0, ge=0, le=80)
    job_title: str | None = Field(default=None, max_length=160)


class Candidate(CandidateCreate):
    id: UUID = Field(default_factory=uuid4)
    stage: CandidateStage = CandidateStage.NEW
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MatchResult(BaseModel):
    candidate: Candidate
    score: int = Field(ge=0, le=100)
    matched_skills: list[str]
    missing_skills: list[str]
    explanation: str

