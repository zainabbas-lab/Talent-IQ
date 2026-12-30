from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.domain.models import MatchResult
from app.db.session import get_db
from app.repositories import CandidateRepository, JobRepository

router = APIRouter(prefix="/matching", tags=["matching"])


@router.get("/jobs/{job_id}", response_model=list[MatchResult])
def match_candidates(job_id: UUID, db: Session = Depends(get_db)) -> list[MatchResult]:
    job = JobRepository(db).get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    required = {skill.casefold() for skill in job.required_skills}
    results: list[MatchResult] = []
    for candidate in CandidateRepository(db).list():
        candidate_skills = {skill.casefold() for skill in candidate.skills}
        matched = sorted(required & candidate_skills)
        missing = sorted(required - candidate_skills)
        score = round((len(matched) / len(required)) * 100) if required else 0
        results.append(
            MatchResult(
                candidate=candidate,
                score=score,
                matched_skills=matched,
                missing_skills=missing,
                explanation=(f"Matched {len(matched)} of {len(required)} required skills. "
                             "This is an initial transparent baseline and is not an automated hiring decision."),
            )
        )
    return sorted(results, key=lambda result: result.score, reverse=True)

