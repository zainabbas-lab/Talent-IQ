"""Public intake and authenticated, owner-scoped job application management."""
import hashlib
from pathlib import PurePath
from uuid import UUID
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, EmailStr, Field, ValidationError, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.auth import authenticated, audit, limit
from app.db.session import get_db
from app.db.models import JobRecord, CandidateRecord
from app.db.applications import ApplicationRecord
from app.services.application_processing import process_application

public = APIRouter(prefix="/careers", tags=["public applications"])
private = APIRouter(prefix="/jobs", tags=["job applications"], dependencies=[Depends(authenticated)])


class Applicant(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    email: EmailStr = Field(max_length=254)
    phone: str = Field(min_length=7, max_length=40)
    location: str = Field(max_length=160)

    @field_validator("name", "email", "phone", "location", mode="before")
    @classmethod
    def clean(cls, value):
        return value.strip()


class ApplicationSelection(BaseModel):
    ids: list[UUID] = Field(min_length=1, max_length=100)


def find_job(db, job_id, public_view=False):
    query = select(JobRecord).where(JobRecord.id == str(job_id), ~JobRecord.deleted)
    query = query.where(JobRecord.status != "draft") if public_view else query.where(JobRecord.owner == db.info["owner"])
    job = db.scalar(query)
    if not job:
        raise HTTPException(404, "Job opening not found.")
    return job


@public.get("/{job_id}")
def public_job(job_id: UUID, db: Session = Depends(get_db)):
    job = find_job(db, job_id, True)
    return {key: getattr(job, key) for key in ("id", "title", "department", "description", "required_skills", "status")}


@public.post("/{job_id}/applications", status_code=201)
async def apply(job_id: UUID, request: Request, background: BackgroundTasks,
                name: str = Form(...), email: str = Form(...), phone: str = Form(...),
                location: str = Form(""), consent: bool = Form(...), resume: UploadFile = File(...),
                db: Session = Depends(get_db)):
    job = find_job(db, job_id, True)
    if job.status != "open":
        raise HTTPException(409, "Applications are currently closed for this role.")
    if not consent:
        raise HTTPException(422, "Consent is required to submit an application.")
    try:
        fields = Applicant(name=name, email=email, phone=phone, location=location)
    except ValidationError:
        raise HTTPException(422, "Enter a valid name, email and phone number.") from None
    limit(db, request, str(fields.email).lower(), 5)
    content = await resume.read(10 * 1024 * 1024 + 1)
    filename = PurePath((resume.filename or "").replace("\\", "/")).name[:255]
    if not content or len(content) > 10 * 1024 * 1024:
        raise HTTPException(422, "Upload a non-empty resume up to 10 MB.")
    if not ((filename.lower().endswith(".pdf") and content.startswith(b"%PDF-")) or
            (filename.lower().endswith(".docx") and content.startswith(b"PK"))):
        raise HTTPException(422, "Upload a PDF or DOCX resume.")
    application = ApplicationRecord(job_id=str(job_id), name=fields.name,
        email=str(fields.email).lower(), phone=fields.phone, location=fields.location,
        filename=filename, resume_hash=hashlib.sha256(content).hexdigest(), content=content)
    db.add(application)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "An application with these details or this resume already exists for this job.") from None
    background.add_task(process_application, application.id)
    return {"reference": application.id}


@private.get("/{job_id}/applications")
def list_applications(job_id: UUID, db: Session = Depends(get_db)):
    find_job(db, job_id)
    rows = db.scalars(select(ApplicationRecord).where(ApplicationRecord.job_id == str(job_id)).order_by(ApplicationRecord.created_at.desc())).all()
    result = []
    for row in rows:
        candidate = db.get(CandidateRecord, row.candidate_id) if row.candidate_id else None
        result.append(dict(id=row.id, name=row.name, email=row.email, phone=row.phone,
            location=row.location, filename=row.filename, status=row.status,
            created_at=row.created_at, report=row.report, candidate_id=row.candidate_id,
            stage=candidate.stage if candidate else None))
    return result


def find_application(db, job_id, application_id):
    find_job(db, job_id)
    row = db.scalar(select(ApplicationRecord).where(ApplicationRecord.id == str(application_id), ApplicationRecord.job_id == str(job_id)).with_for_update())
    if not row:
        raise HTTPException(404, "Application not found.")
    return row


@private.delete("/{job_id}/applications/{application_id}", status_code=204)
def delete_application(job_id: UUID, application_id: UUID, db: Session = Depends(get_db)):
    row = find_application(db, job_id, application_id)
    job = find_job(db, job_id)
    db.delete(row)
    audit(db, f"Deleted application • {row.name} • {job.title}")
    db.commit()


@private.post("/{job_id}/applications/bulk-delete", status_code=204)
def bulk_delete_applications(job_id: UUID, payload: ApplicationSelection, db: Session = Depends(get_db)):
    job = find_job(db, job_id)
    rows = db.scalars(select(ApplicationRecord).where(
        ApplicationRecord.job_id == str(job_id),
        ApplicationRecord.id.in_([str(item) for item in payload.ids]),
    )).all()
    if len(rows) != len(payload.ids):
        raise HTTPException(404, "One or more applications were not found.")
    for row in rows:
        db.delete(row)
    audit(db, f"Deleted {len(rows)} applications • {job.title}")
    db.commit()


@private.get("/{job_id}/applications/{application_id}/resume")
def download_resume(job_id: UUID, application_id: UUID, db: Session = Depends(get_db)):
    row = find_application(db, job_id, application_id)
    from urllib.parse import quote
    return Response(row.content, media_type="application/octet-stream", headers={
        "Content-Disposition": "attachment; filename*=UTF-8''" + quote(row.filename),
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})


@private.post("/{job_id}/applications/{application_id}/retry", status_code=202)
def retry(job_id: UUID, application_id: UUID, background: BackgroundTasks, db: Session = Depends(get_db)):
    row = find_application(db, job_id, application_id)
    if row.status not in ("received", "needs_attention"):
        raise HTTPException(409, "This application is already processing or reviewed.")
    background.add_task(process_application, row.id)
    return {"status": row.status}


@private.post("/{job_id}/applications/{application_id}/shortlist")
def shortlist(job_id: UUID, application_id: UUID, db: Session = Depends(get_db)):
    row = find_application(db, job_id, application_id)
    if row.candidate_id:
        return {"candidate_id": row.candidate_id}
    job = find_job(db, job_id)
    report = row.report or {}
    candidate = CandidateRecord(owner=db.info["owner"], name=row.name, email=row.email,
        phone=row.phone, location=row.location, resume_filename=row.filename,
        resume_hash=row.resume_hash, job_title=job.title[:160], stage="shortlisted",
        skills=report.get("matched_skills", []), headline="Applied for " + job.title[:200])
    db.add(candidate)
    db.flush()
    row.candidate_id = candidate.id
    audit(db, f"Shortlisted applicant • {row.name} • {job.title}")
    db.commit()
    return {"candidate_id": candidate.id}
