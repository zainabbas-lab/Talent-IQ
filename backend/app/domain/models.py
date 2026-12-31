from datetime import datetime, timezone
from enum import Enum
from html.parser import HTMLParser
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator
import unicodedata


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


class JobFields(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    department: str = Field(default="Engineering", max_length=120)
    description: str = Field(default="", max_length=20_000)
    required_skills: list[str] = Field(default_factory=list)


class DescriptionText(HTMLParser):
    has_text = False

    def handle_data(self, data):
        if any(not c.isspace() and unicodedata.category(c) not in ("Cc", "Cf") for c in data):
            self.has_text = True


class JobCreate(JobFields):
    description: str = Field(min_length=1, max_length=20_000)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        parser = DescriptionText()
        parser.feed(value)
        parser.close()
        if not parser.has_text:
            raise ValueError("Enter a job description.")
        return value

    @field_validator("title", "department", mode="before")
    @classmethod
    def normalize(cls, value):
        if not isinstance(value, str):
            raise ValueError("Enter text.")
        value = " ".join("".join(c for c in value if unicodedata.category(c) not in ("Cf","Cc")).split())
        if not any(c.isalpha() for c in value):
            raise ValueError("Include letters in the name.")
        return value

    @field_validator("required_skills")
    @classmethod
    def validate_skills(cls, values):
        skills = list(dict.fromkeys(s.strip() for s in values))
        if any(not any(c.isalnum() for c in skill) for skill in skills):
            raise ValueError("Enter valid skills.")
        return skills


class Job(JobFields):
    id: UUID = Field(default_factory=uuid4)
    status: JobStatus = JobStatus.DRAFT
    candidate_count: int = 0
    application_count: int = 0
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
    auto_shortlisted: bool = False
    local_review: bool = False
    evidence: dict[str,str] = Field(default_factory=dict)
    question: str = ""
    candidate: Candidate
    score: int = Field(ge=0, le=100)
    matched_skills: list[str]
    missing_skills: list[str]
    explanation: str

