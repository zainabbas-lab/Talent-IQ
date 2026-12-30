from collections.abc import Callable

from sqlalchemy.orm import Session

from app.db.models import JobRecord
from app.domain.models import CandidateStage, MatchResult
from app.services.resume_analysis import analyze_resume


class RecruitmentAgent:
    """Runs the resume review plan and reports each agent step to the caller."""

    name = "TalentIQ Recruitment Agent"

    def __init__(self, db: Session, owner: str, job: JobRecord, report: Callable[[str], None], threshold: int):
        self.db = db
        self.owner = owner
        self.job = job
        self.report = report
        self.threshold = threshold

    def run(self, filename: str, content: bytes) -> MatchResult:
        result = analyze_resume(self.db, self.owner, self.job, filename, content, self.report)
        self.report("decision")
        if result.matched_skills and result.score >= self.threshold:
            result.candidate.stage = CandidateStage.SHORTLISTED
            result.auto_shortlisted = True
            source = "keyword coverage" if result.local_review else "AI evidence coverage"
            result.explanation += (
                f" Automatically shortlisted at {result.score}% {source}"
                f" (threshold {self.threshold}%)."
            )
        return result
