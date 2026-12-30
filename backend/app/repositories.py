from app.auth import audit
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.db.models import CandidateRecord, JobRecord
from app.domain.models import (
    Candidate,
    CandidateCreate,
    CandidateStage,
    Job,
    JobCreate,
    JobStatus,
)


def to_job(r: JobRecord) -> Job:
    return Job(
        id=r.id,
        title=r.title,
        department=r.department,
        description=r.description,
        required_skills=r.required_skills,
        status=r.status,
        created_at=r.created_at,
    )


def to_candidate(r: CandidateRecord) -> Candidate:
    return Candidate(
        id=r.id,
        name=r.name,
        email=r.email,
        phone=r.phone,
        location=r.location,
        resume_filename=r.resume_filename,
        resume_hash=r.resume_hash,
        headline=r.headline,
        skills=r.skills,
        years_experience=r.years_experience,
        job_title=r.job_title,
        stage=r.stage,
        created_at=r.created_at,
    )


class JobRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self) -> list[Job]:
        return [
            to_job(r)
            for r in self.db.scalars(
                select(JobRecord)
                .where(JobRecord.owner == self.db.info["owner"], ~JobRecord.deleted)
                .order_by(JobRecord.created_at.desc())
            )
        ]

    def get(self, job_id: UUID) -> Job | None:
        r = self.db.scalar(
            select(JobRecord).where(
                JobRecord.id == str(job_id),
                JobRecord.owner == self.db.info["owner"],
                ~JobRecord.deleted,
            )
        )
        return to_job(r) if r else None

    def create(self, p: JobCreate) -> Job:
        r = JobRecord(owner=self.db.info["owner"], **p.model_dump())
        self.db.add(r)
        audit(self.db, "Created " + (r.title if isinstance(r, JobRecord) else r.name))
        self.db.commit()
        self.db.refresh(r)
        return to_job(r)

    def update_status(self, job_id: UUID, value: JobStatus) -> Job | None:
        r = self.db.scalar(
            select(JobRecord).where(
                JobRecord.id == str(job_id),
                JobRecord.owner == self.db.info["owner"],
                ~JobRecord.deleted,
            )
        )
        if not r:
            return None
        r.status = value.value
        audit(self.db, r.title + " • " + value.value)
        self.db.commit()
        self.db.refresh(r)
        return to_job(r)


class CandidateRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self) -> list[Candidate]:
        return [
            to_candidate(r)
            for r in self.db.scalars(
                select(CandidateRecord)
                .where(CandidateRecord.owner == self.db.info["owner"])
                .order_by(CandidateRecord.created_at.desc())
            )
        ]

    def get(self, candidate_id: UUID) -> Candidate | None:
        r = self.db.scalar(
            select(CandidateRecord).where(
                CandidateRecord.id == str(candidate_id),
                CandidateRecord.owner == self.db.info["owner"],
            )
        )
        return to_candidate(r) if r else None

    def create(self, p: CandidateCreate) -> Candidate:
        r = CandidateRecord(owner=self.db.info["owner"], stage="shortlisted", **p.model_dump())
        self.db.add(r)
        audit(self.db, "Created " + (r.title if isinstance(r, JobRecord) else r.name))
        self.db.commit()
        self.db.refresh(r)
        return to_candidate(r)

    def update_stage(
        self, candidate_id: UUID, value: CandidateStage
    ) -> Candidate | None:
        r = self.db.scalar(
            select(CandidateRecord).where(
                CandidateRecord.id == str(candidate_id),
                CandidateRecord.owner == self.db.info["owner"],
            ).with_for_update()
        )
        if not r:
            return None
        from app.domain.pipeline import TRANSITIONS
        from fastapi import HTTPException
        if r.stage == value.value:
            return to_candidate(r)
        if value.value not in TRANSITIONS.get(r.stage, set()):
            raise HTTPException(409, f"Cannot move a candidate from {r.stage} to {value.value}. Refresh to see the current stage.")
        previous = r.stage
        r.stage = value.value
        audit(self.db, f"Candidate {r.id} • {previous} → {value.value}")
        self.db.commit()
        self.db.refresh(r)
        return to_candidate(r)
