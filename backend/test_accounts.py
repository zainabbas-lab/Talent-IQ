import subprocess, sys, tempfile, os, unittest
from unittest.mock import patch


class Accounts(unittest.IsolatedAsyncioTestCase):
    async def test_flow(self):
        if __name__ != "__main__":
            self.skipTest("Run python test_accounts.py for isolated database")
        import httpx
        from app.main import app
        from app.core.config import settings

        def client():
            return httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://localhost/api/v1/",
                headers={"X-TalentIQ": "1"},
            )

        async with client() as a, client() as b:
            assert (await a.get("jobs")).status_code == 401
            data = dict(email="demo@example.com", password="test-password-987")
            signup = dict(data, full_name="Demo Recruiter", confirm_password=data["password"])
            assert (await a.post("auth/signup", json=dict(signup, confirm_password="wrong"))).status_code == 422
            assert (await a.post("auth/signup", json=signup)).is_success
            assert (await a.get("auth/me")).json()["full_name"] == "Demo Recruiter"
            assert (
                await b.post("auth/signup", json=dict(signup, email="other@example.com"))
            ).is_success
            job = (await a.post("jobs", json={"title": "Engineer"})).json()
            url = "jobs/" + job["id"]
            assert (await b.get("jobs")).json() == []
            assert (await b.delete(url)).status_code == 404
            assert (await a.delete(url)).status_code == 204
            assert (await a.get("jobs")).json() == []
            assert len((await a.get("auth/history")).json()) == 3
            from io import BytesIO
            from docx import Document
            document = Document()
            document.add_paragraph("Python engineer")
            content = BytesIO()
            document.save(content)
            upload_job = (await a.post("jobs",json={"title":"Upload test","required_skills":["Python"]})).json()
            endpoint = "matching/jobs/"+upload_job["id"]+"/resume"
            files = {"resume":("test.docx",content.getvalue(),"application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
            first = await a.post(endpoint,files=files)
            assert first.status_code==200,first.text
            assert (await a.get("candidates")).json()==[]
            assert (await a.post(endpoint,files=files)).status_code==200
            first=await a.post(endpoint+"?shortlist=true",files=files)
            assert first.status_code==200,first.text
            assert first.json()["candidate"]["stage"]=="shortlisted"
            assert (await a.post(endpoint,files=files)).status_code==409
            assert (await a.delete("candidates/"+first.json()["candidate"]["id"])).status_code==204
            second = await a.post(endpoint+"?shortlist=true",files=files)
            assert second.status_code==200,second.text
            assert (await a.delete("candidates/"+second.json()["candidate"]["id"])).status_code==204
            candidate=(await a.post("candidates",json={"name":"Test Candidate","skills":["Python"]})).json()
            candidate_url="candidates/"+candidate["id"]
            from app.db.session import SessionLocal
            from app.db.models import CandidateRecord, JobRecord
            with SessionLocal() as verify:
                assert verify.get(CandidateRecord,candidate["id"]) is not None
                assert verify.get(JobRecord,job["id"]) is None
            assert (await b.delete(candidate_url)).status_code==404
            for stage in ("shortlisted","interview","hired"):
                changed=await a.patch(candidate_url+"/stage",params={"stage":stage})
                assert changed.status_code==200
                with SessionLocal() as verify:
                    assert verify.get(CandidateRecord,candidate["id"]).stage==stage
                assert (await a.get("candidates")).json()[0]["stage"]==stage
                if stage in ("interview", "hired"):
                    assert (await a.patch(candidate_url+"/stage",params={"stage":"shortlisted"})).status_code==409
            assert (await a.patch(candidate_url+"/stage",params={"stage":"interview"})).status_code==409
            assert (await a.delete(candidate_url)).status_code==204
            with SessionLocal() as verify:
                assert verify.get(CandidateRecord,candidate["id"]) is None
            assert (await a.get("candidates")).json()==[]
            assert (await a.delete(candidate_url)).status_code==404
            with patch("app.auth.smtplib.SMTP") as smtp, patch.object(
                settings, "smtp_host", "mock"
            ), patch.object(settings, "smtp_from", "team@example.com"):
                await a.post("auth/forgot", json={"email": data["email"]})
                token = (
                    smtp.return_value.__enter__.return_value.send_message.call_args.args[
                        0
                    ]
                    .get_content()
                    .split("#reset=")[1]
                    .strip()
                )
            reset = dict(token=token, password="updated-password-123")
            assert (await a.post("auth/reset", json=reset)).is_success
            assert (await a.post("auth/reset", json=reset)).status_code == 400
            assert (await a.get("auth/me")).status_code == 401
            assert (await a.post("auth/login", json=data)).status_code == 401
            data["password"] = reset["password"]
            assert (await a.post("auth/login", json=data)).is_success
            assert len((await a.get("auth/sessions")).json()) == 1
            assert (await a.delete("auth/sessions/current")).is_success
            assert (await a.get("auth/me")).status_code == 401


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        os.environ["DATABASE_URL"] = "sqlite:///" + d + "/test.db"
        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)
        unittest.main()
