"""Run with python -m unittest test_applications; no external database or AI calls."""
import unittest
from unittest.mock import patch
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi import FastAPI, Depends
from fastapi.testclient import TestClient
from app.api.routes import applications
from app.auth import authenticated
from app.db.base import Base
from app.db.session import get_db
from app.db.models import JobRecord, CandidateRecord
from app.db.applications import ApplicationRecord


class ApplicationFlow(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        event.listen(self.engine, "connect", lambda connection, _: connection.execute("PRAGMA foreign_keys=ON"))
        Base.metadata.create_all(self.engine)
        self.session = sessionmaker(self.engine, expire_on_commit=False)
        self.owner = "recruiter"
        def db_session():
            with self.session() as db:
                yield db
        def auth(db=Depends(get_db)):
            db.info["owner"] = self.owner
        app = FastAPI()
        app.include_router(applications.public)
        app.include_router(applications.private)
        app.dependency_overrides[get_db] = db_session
        app.dependency_overrides[authenticated] = auth
        self.client = TestClient(app)
        self.patches = [patch.object(applications, "limit"), patch.object(applications, "process_application"), patch.object(applications, "audit")]
        for item in self.patches:
            item.start()
        with self.session() as db:
            job = JobRecord(owner=self.owner, title="Engineer", department="Engineering", description="Build software", status="open")
            db.add(job); db.commit(); self.job = job.id

    def tearDown(self):
        for item in self.patches:
            item.stop()
        self.client.close()
        self.engine.dispose()

    def submit(self, **changes):
        data = dict(name="Applicant", email="person@example.com", phone="03001234567", consent="true")
        data.update(changes)
        return self.client.post(f"/careers/{self.job}/applications", data=data, files={"resume": ("cv.pdf", b"%PDF-1.7 test", "application/pdf")})

    def test_submission_is_private_persistent_and_job_scoped(self):
        result = self.submit()
        self.assertEqual(result.status_code, 201, result.text)
        reference = result.json()["reference"]
        self.assertEqual(self.submit().status_code, 409)
        with self.session() as db:
            self.assertEqual(db.get(ApplicationRecord, reference).content, b"%PDF-1.7 test")
        endpoint = f"/jobs/{self.job}/applications"
        rows = self.client.get(endpoint).json()
        self.assertEqual(len(rows), 1)
        self.assertNotIn("content", rows[0])
        shortlisted = self.client.post(endpoint + f"/{reference}/shortlist")
        self.assertEqual(shortlisted.status_code, 200, shortlisted.text)
        self.assertEqual(self.client.post(endpoint + f"/{reference}/shortlist").json(), shortlisted.json())
        with self.session() as db:
            candidate = db.get(CandidateRecord, shortlisted.json()["candidate_id"])
            self.assertEqual(candidate.email, "person@example.com")
            candidate.stage = "interview"; db.commit()
        self.assertEqual(self.client.get(endpoint).json()[0]["stage"], "interview")
        self.owner = "someone-else"
        self.assertEqual(self.client.get(endpoint).status_code, 404)
        self.assertEqual(self.client.get(endpoint + f"/{reference}/resume").status_code, 404)

    def test_delete_single_bulk_and_ownership(self):
        reference = self.submit().json()["reference"]
        endpoint = f"/jobs/{self.job}/applications"
        self.owner = "someone-else"
        self.assertEqual(self.client.delete(endpoint + "/" + reference).status_code, 404)
        self.owner = "recruiter"
        self.assertEqual(self.client.delete(endpoint + "/" + reference).status_code, 204)
        with self.session() as db:
            self.assertIsNone(db.get(ApplicationRecord, reference))
        reference = self.submit().json()["reference"]
        response = self.client.post(endpoint + "/bulk-delete", json={"ids":[reference]})
        self.assertEqual(response.status_code, 204, response.text)
        self.assertEqual(self.client.get(endpoint).json(), [])

    def test_closed_draft_and_invalid_submission(self):
        self.assertEqual(self.submit(name="   ").status_code, 422)
        self.assertEqual(self.submit(consent="false").status_code, 422)
        with self.session() as db:
            job = db.get(JobRecord, self.job); job.status="closed"; db.commit()
        self.assertEqual(self.submit().status_code, 409)
        self.assertEqual(self.client.get(f"/careers/{self.job}").status_code, 200)
        with self.session() as db:
            job = db.get(JobRecord, self.job); job.status="draft"; db.commit()
        self.assertEqual(self.client.get(f"/careers/{self.job}").status_code, 404)

    def test_same_resume_can_apply_to_another_job_and_deletion_cascades(self):
        self.assertEqual(self.submit().status_code, 201)
        with self.session() as db:
            job = JobRecord(owner=self.owner, title="Another job", department="Engineering", description="Build", status="open")
            db.add(job); db.commit(); self.job=job.id
        self.assertEqual(self.submit().status_code, 201)
        with self.session() as db:
            row = db.query(ApplicationRecord).filter_by(job_id=self.job).one()
            reference=row.id
            db.delete(db.get(JobRecord, self.job)); db.commit()
        with self.session() as db:
            self.assertIsNone(db.get(ApplicationRecord, reference))
