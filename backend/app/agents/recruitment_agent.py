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

    def run(self, filename: str, content: bytes, *, check_duplicate: bool = True) -> MatchResult:
        result = analyze_resume(
            self.db, self.owner, self.job, filename, content, self.report,
            check_duplicate=check_duplicate,
        )
        self.report("decision")
        # The local matcher is a complete fallback when the LLM is unavailable.
        # It uses the same required-skill coverage threshold as the AI decision.
        criteria_met = bool(result.matched_skills) and result.score >= self.threshold
        if criteria_met:
            result.candidate.stage = CandidateStage.SHORTLISTED
            result.auto_shortlisted = True
            source = "local criteria coverage" if result.local_review else "AI evidence coverage"
            result.explanation += (
                f" Automatically shortlisted at {result.score}% {source}"
                f" (threshold {self.threshold}%)."
            )
        elif result.local_review:
            result.explanation += (
                f" Local criteria review completed at {result.score}%."
                f" Automatic shortlist threshold is {self.threshold}%."
            )
        return result
