import hashlib
import logging
from app.core.config import settings
from app.services.local_review import mentions
import re
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import CandidateRecord, JobRecord
from app.domain.models import Candidate, MatchResult
from collections.abc import Callable
from app.services.resume_parser import extract_resume_text


def analyze_resume(db: Session, owner: str, job: JobRecord, filename: str, content: bytes, report: Callable[[str], None], *, check_duplicate: bool = True) -> MatchResult:
    report("duplicate")
    digest = hashlib.sha256(content).hexdigest()
    duplicate = db.scalar(select(CandidateRecord).where(
        CandidateRecord.owner == owner, CandidateRecord.resume_hash == digest
    ))
    if check_duplicate and duplicate:
        raise ValueError(f"Duplicate resume. This CV is already saved as {duplicate.name}.")
    report("read")
    try:
        text = extract_resume_text(filename, content).replace("\x00", "").strip()
    except Exception:
        raise ValueError("Cannot open this document. Export an unlocked PDF or DOCX and upload it again.") from None
    if not text.strip():
        raise ValueError("No text found. Upload a searchable PDF or a DOCX with selectable text.")
    db.commit()
    skills = {s.strip() for s in job.required_skills if s.strip()}
    answer = None
    if skills and settings.groq_api_key.get_secret_value().strip():
        try:
            from app.agents.groq_review import review
            answer = review(job, text, report)
        except Exception as exc:
            logging.getLogger(__name__).warning("AI review unavailable (%s)", type(exc).__name__)
    if answer is None:
        report("local")
        evidence = mentions(text, skills)
        summary = ("AI report unavailable. This score counts keyword mentions. Verify experience against the original CV."
                   if skills else "This job has no required skills. Review the CV manually.")
    else:
        evidence, summary = answer.evidence, answer.summary
    matched = sorted(evidence)
    missing = sorted(skills - set(matched))
    score = round(100 * len(matched) / len(skills)) if skills else 0
    report("profile")
    name = filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title()
    email = re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text)
    phone = re.search(r"(?:\+?\d[\d ()-]{7,}\d)", text)
    location = re.search(r"(?:Location|Based in|Residence)\s*[:\-]\s*([^\n,]+)", text, re.I)
    candidate = Candidate(
        id=uuid4(), name=name[:160] if len(name.strip())>=2 else "Uploaded resume", headline="Resume uploaded for analysis", email=email.group(0)[:320] if email else None,
        phone=phone.group(0).strip()[:40] if phone else None,
        location=location.group(1).strip()[:160] if location else None,
        resume_filename=filename, resume_hash=digest, job_title=job.title, skills=matched,
    )
    return MatchResult(candidate=candidate, score=score, matched_skills=matched,
        missing_skills=missing,
        local_review=answer is None, evidence=evidence, question=answer.question if answer else "", explanation=summary)
