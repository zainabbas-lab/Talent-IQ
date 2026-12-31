"""Background review retains the original application even when analysis fails."""
import logging
from sqlalchemy import select, update
from app.db.applications import ApplicationRecord
from app.db.models import CandidateRecord, JobRecord
from app.db.session import SessionLocal
from app.agents.recruitment_agent import RecruitmentAgent
from app.core.config import settings


def process_application(application_id: str):
    with SessionLocal() as db:
        claimed = db.execute(update(ApplicationRecord).where(
            ApplicationRecord.id == application_id,
            ApplicationRecord.status.in_(["received", "needs_attention"]),
        ).values(status="processing"))
        db.commit()
        if not claimed.rowcount:
            return
        application = db.get(ApplicationRecord, application_id)
        job = db.get(JobRecord, application.job_id)
        if not job:
            return
        db.info["owner"] = job.owner
        try:
            agent = RecruitmentAgent(
                db, job.owner, job, lambda step: None,
                settings.auto_shortlist_threshold,
            )
            result = agent.run(
                application.filename, application.content, check_duplicate=False,
            )
            application.report = result.model_dump(mode="json")
            if result.auto_shortlisted:
                candidate = db.scalar(select(CandidateRecord).where(
                    CandidateRecord.owner == job.owner,
                    CandidateRecord.resume_hash == result.candidate.resume_hash,
                ))
                if candidate is None:
                    candidate = CandidateRecord(
                        id=str(result.candidate.id), owner=job.owner,
                        name=result.candidate.name, email=result.candidate.email,
                        phone=result.candidate.phone, location=result.candidate.location,
                        resume_filename=result.candidate.resume_filename,
                        resume_hash=result.candidate.resume_hash,
                        headline=result.candidate.headline,
                        skills=result.candidate.skills,
                        years_experience=result.candidate.years_experience,
                        job_title=job.title[:160], stage="shortlisted",
                    )
                    db.add(candidate)
                    db.flush()
                elif candidate.stage in ("new", "screening"):
                    candidate.stage = "shortlisted"
                application.candidate_id = str(candidate.id)
                application.status = "shortlisted"
                from app.auth import audit
                source = "local criteria" if result.local_review else "AI evidence"
                audit(db, f"Auto-shortlisted applicant • {candidate.name} • {job.title} • {source} • {result.score}%")
            else:
                application.status = "ready"
            db.commit()
        except Exception:
            db.rollback()
            logging.getLogger(__name__).exception("Application review failed: %s", application_id)
            application = db.get(ApplicationRecord, application_id)
            if application:
                application.status = "needs_attention"
                db.commit()
