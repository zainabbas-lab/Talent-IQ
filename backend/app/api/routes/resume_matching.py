from uuid import uuid4
import re
import hashlib

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.db.session import get_db
from app.db.models import CandidateRecord
from app.domain.models import Candidate, MatchResult
from app.repositories import JobRepository
from app.services.resume_parser import extract_resume_text

router = APIRouter(prefix="/matching", tags=["matching"])


@router.post("/jobs/{job_id}/resume", response_model=MatchResult)
async def match_resume_to_job(
    job_id: str, resume: UploadFile = File(...), db: Session = Depends(get_db), shortlist: bool = False
) -> MatchResult:
    job = JobRepository(db).get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if shortlist:
        from app.db.accounts import accounts
        db.execute(select(accounts.c.id).where(accounts.c.id == db.info["owner"]).with_for_update()).first()
    if not resume.filename or not resume.filename.lower().endswith((".pdf", ".docx")):
        raise HTTPException(status_code=400, detail="Resume must be a PDF or DOCX file")
    content = await resume.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Resume must be smaller than 10 MB")
    resume_hash = hashlib.sha256(content).hexdigest()
    duplicate = db.scalar(select(CandidateRecord).where(CandidateRecord.owner == db.info["owner"], CandidateRecord.resume_hash == resume_hash))
    if duplicate:
        if shortlist:
            from app.repositories import to_candidate
            return MatchResult(candidate=to_candidate(duplicate),score=0,matched_skills=[],missing_skills=[],explanation="Already saved")
        raise HTTPException(status_code=409, detail=f"Duplicate resume. This CV is already saved as {duplicate.name}.")
    try:
        text = extract_resume_text(resume.filename, content)
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"Could not read resume: {exc}"
        ) from exc
    if not text:
        raise HTTPException(status_code=400, detail="No readable text found in resume")

    searchable = text.casefold()
    matched = sorted(
        {skill for skill in job.required_skills if skill.casefold() in searchable}
    )
    missing = sorted(
        {skill for skill in job.required_skills if skill.casefold() not in searchable}
    )
    score = (
        round((len(matched) / len(job.required_skills)) * 100)
        if job.required_skills
        else 0
    )
    candidate_name = (
        resume.filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title()
    )
    email_match = re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text)
    phone_match = re.search(r"(?:\+?\d[\d ()-]{7,}\d)", text)
    location_match = re.search(r"(?:Location|Based in|Residence)\s*[:\-]\s*([^\n,]+)", text, re.I)
    candidate_record = CandidateRecord(
        id=str(uuid4()),
        owner=db.info["owner"],
        name=candidate_name,
        headline="Resume uploaded for analysis",
        email=email_match.group(0) if email_match else None,
        phone=phone_match.group(0).strip() if phone_match else None,
        location=location_match.group(1).strip() if location_match else None,
        resume_filename=resume.filename,
        resume_hash=resume_hash,
        job_title=job.title,
        skills=matched,
        stage="shortlisted" if shortlist else "new",
    )
    if shortlist:
        db.add(candidate_record)
        db.flush()
    candidate = Candidate(
        id=candidate_record.id,
        name=candidate_record.name,
        headline=candidate_record.headline,
        skills=candidate_record.skills,
        stage=candidate_record.stage,
        email=candidate_record.email,
        phone=candidate_record.phone,
        location=candidate_record.location,
        resume_filename=candidate_record.resume_filename,
        job_title=candidate_record.job_title,
    )
    from app.auth import audit

    if shortlist:
        audit(db, f"Candidate shortlisted • {candidate_name} • {job.title}")
        db.commit()
    return MatchResult(
        candidate=candidate,
        score=score,
        matched_skills=matched,
        missing_skills=missing,
        explanation=(
            f"The resume contained readable evidence for {len(matched)} of {len(job.required_skills)} required skills. Review the source resume before making a hiring decision."
        ),
    )


@router.post("/jobs/{job_id}/resumes", response_model=list[MatchResult])
async def match_resumes_to_job(
    job_id: str, resumes: list[UploadFile] = File(...), db: Session = Depends(get_db)
) -> list[MatchResult]:
    if len(resumes) > 100:
        raise HTTPException(status_code=413, detail="Upload a maximum of 100 resumes at once")
    results = []
    for resume in resumes:
        results.append(await match_resume_to_job(job_id, resume, db))
    return results
