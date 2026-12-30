from sqlalchemy import select
from concurrent.futures import ThreadPoolExecutor

from app.db.models import CandidateRecord, JobRecord, ResumeTaskRecord
from app.db.session import SessionLocal
from app.db.accounts import accounts
from app.agents.recruitment_agent import RecruitmentAgent
from app.core.config import settings


def process_resume_batch(task_ids: list[str]) -> None:
    workers = min(4, max(1, len(task_ids)))
    with ThreadPoolExecutor(max_workers=workers, thread_name_prefix="talentiq-agent") as pool:
        list(pool.map(process_resume_task, task_ids))


def process_resume_task(task_id: str, publish=None) -> None:
    with SessionLocal() as db:
        task = db.get(ResumeTaskRecord, task_id)
        if not task or task.status != "queued":
            return
        # Background sessions do not pass through the request authentication dependency.
        # Restore the owner context before repositories and audit logging use the session.
        db.info["owner"] = task.owner
        task.status = "processing"
        db.commit()
        steps = []
        try:
            job = db.scalar(select(JobRecord).where(
                JobRecord.id == task.job_id, JobRecord.owner == task.owner, ~JobRecord.deleted
            ))
            if not job:
                raise ValueError("The selected job opening is no longer available.")
            def report(step: str) -> None:
                steps.append(step)
                task.agent_steps = steps.copy()
                if publish:
                    publish(dict(id=task_id, status="processing", agent_steps=steps.copy()))
                else:
                    db.commit()
            agent = RecruitmentAgent(db, task.owner, job, report, settings.auto_shortlist_threshold)
            result = agent.run(task.filename, task.content)
            report("save")
            if result.auto_shortlisted:
                candidate = result.candidate
                # Serialize with manual shortlist requests for the same recruiter.
                db.execute(select(accounts.c.id).where(accounts.c.id == task.owner).with_for_update()).first()
                existing = db.scalar(select(CandidateRecord.id).where(
                    CandidateRecord.owner == task.owner,
                    CandidateRecord.resume_hash == candidate.resume_hash,
                ))
                if existing:
                    raise ValueError("This resume is already saved in Candidates.")
                db.add(CandidateRecord(
                    id=str(candidate.id), owner=task.owner, name=candidate.name,
                    email=candidate.email, phone=candidate.phone, location=candidate.location,
                    resume_filename=candidate.resume_filename, resume_hash=candidate.resume_hash,
                    headline=candidate.headline, skills=candidate.skills,
                    years_experience=candidate.years_experience, job_title=candidate.job_title,
                    stage="shortlisted",
                ))
                from app.auth import audit
                source = "Local keywords" if result.local_review else "AI evidence"
                audit(db, f"Auto-shortlisted • {candidate.name} • {job.title} • {source} • {result.score}%")
            task.result = result.model_dump(mode="json")
            task.status = "completed"
            task.content = b""
            db.commit()
        except Exception as exc:
            db.rollback()
            task = db.get(ResumeTaskRecord, task_id)
            if task:
                task.status = "failed"
                task.agent_steps = steps
                task.error = str(exc)[:500] if isinstance(exc, ValueError) else "Could not process this resume. Check the file and try again."
                task.content = b""
                db.commit()
        if publish and task:
            publish(dict(id=task_id, status=task.status, agent_steps=task.agent_steps,
                         result=task.result, error=task.error))
