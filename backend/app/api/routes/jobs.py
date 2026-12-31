from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.domain.models import Job, JobCreate, JobStatus
from app.db.session import get_db
from app.repositories import JobRepository

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("", response_model=list[Job])
def list_jobs(db: Session = Depends(get_db)) -> list[Job]:
    from sqlalchemy import select, func
    from app.db.applications import ApplicationRecord
    jobs = JobRepository(db).list()
    if jobs:
        counts = dict(db.execute(select(ApplicationRecord.job_id, func.count()).where(
            ApplicationRecord.job_id.in_([str(job.id) for job in jobs])
        ).group_by(ApplicationRecord.job_id)).all())
        for job in jobs:
            job.application_count = counts.get(str(job.id), 0)
    return jobs


@router.post("", response_model=Job, status_code=status.HTTP_201_CREATED)
def create_job(payload: JobCreate, db: Session = Depends(get_db)) -> Job:
    return JobRepository(db).create(payload)


@router.get("/{job_id}", response_model=Job)
def get_job(job_id: UUID, db: Session = Depends(get_db)) -> Job:
    job = JobRepository(db).get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.patch("/{job_id}/status", response_model=Job)
def update_job_status(job_id: UUID, status_value: JobStatus, db: Session = Depends(get_db)) -> Job:
    job = JobRepository(db).update_status(job_id, status_value)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@router.delete("/{job_id}",status_code=204)
def delete_job(job_id: UUID, db: Session=Depends(get_db)):
    from sqlalchemy import delete
    from app.auth import audit
    from app.db.models import JobRecord
    job=JobRepository(db).get(job_id)
    if not job:
        raise HTTPException(404,"Job not found")
    result = db.execute(
        delete(JobRecord).where(
            JobRecord.id == str(job_id),
            JobRecord.owner == db.info["owner"],
        )
    )
    if not result.rowcount:
        raise HTTPException(404, "Job not found")
    audit(db,"Deleted job • "+job.title)
    db.commit()

