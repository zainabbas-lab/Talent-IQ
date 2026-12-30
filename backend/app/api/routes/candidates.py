from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.domain.models import Candidate, CandidateCreate, CandidateStage
from app.db.session import get_db
from app.repositories import CandidateRepository

router = APIRouter(prefix="/candidates", tags=["candidates"])


@router.delete("/{candidate_id}", status_code=204)
def delete_candidate(candidate_id: UUID, db: Session = Depends(get_db)):
    from sqlalchemy import delete
    from app.db.models import CandidateRecord
    from app.auth import audit
    result = db.execute(delete(CandidateRecord).where(
        CandidateRecord.id == str(candidate_id),
        CandidateRecord.owner == db.info["owner"],
    ))
    if not result.rowcount:
        raise HTTPException(404, "Candidate not found")
    audit(db, "Candidate deleted • " + str(candidate_id))
    db.commit()


@router.get("", response_model=list[Candidate])
def list_candidates(db: Session = Depends(get_db)) -> list[Candidate]:
    return CandidateRepository(db).list()


@router.post("", response_model=Candidate, status_code=status.HTTP_201_CREATED)
def create_candidate(payload: CandidateCreate, db: Session = Depends(get_db)) -> Candidate:
    return CandidateRepository(db).create(payload)


@router.patch("/{candidate_id}/stage", response_model=Candidate)
def update_candidate_stage(candidate_id: UUID, stage: CandidateStage, db: Session = Depends(get_db)) -> Candidate:
    candidate = CandidateRepository(db).update_stage(candidate_id, stage)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return candidate

