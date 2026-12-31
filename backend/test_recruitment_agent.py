import unittest
from unittest.mock import patch
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.db.base import Base
from app.db.models import JobRecord
from app.agents.recruitment_agent import RecruitmentAgent


class LocalShortlistFallback(unittest.TestCase):
    def test_local_criteria_can_auto_shortlist_without_ai(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        Base.metadata.create_all(engine)
        with sessionmaker(engine)() as db:
            job = JobRecord(owner="owner", title="Python Engineer", department="Engineering",
                            description="Build APIs", required_skills=["Python", "FastAPI"])
            db.add(job); db.commit()
            agent = RecruitmentAgent(db, "owner", job, lambda _: None, threshold=80)
            with patch("app.services.resume_analysis.settings.groq_api_key.get_secret_value", return_value=""), \
                 patch("app.services.resume_analysis.extract_resume_text", return_value="Python FastAPI"):
                result = agent.run("candidate.docx", b"Python FastAPI", check_duplicate=False)
            self.assertTrue(result.local_review)
            self.assertTrue(result.auto_shortlisted)
            self.assertEqual(result.score, 100)

    def test_local_criteria_keeps_weak_match_for_review(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        Base.metadata.create_all(engine)
        with sessionmaker(engine)() as db:
            job = JobRecord(owner="owner", title="Python Engineer", department="Engineering",
                            description="Build APIs", required_skills=["Python", "FastAPI", "Docker"])
            db.add(job); db.commit()
            agent = RecruitmentAgent(db, "owner", job, lambda _: None, threshold=80)
            with patch("app.services.resume_analysis.settings.groq_api_key.get_secret_value", return_value=""), \
                 patch("app.services.resume_analysis.extract_resume_text", return_value="Python"):
                result = agent.run("candidate.docx", b"Python", check_duplicate=False)
            self.assertTrue(result.local_review)
            self.assertFalse(result.auto_shortlisted)
            self.assertEqual(result.score, 33)
