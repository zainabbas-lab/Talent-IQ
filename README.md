# TalentIQ

TalentIQ is an AI-assisted recruitment intelligence platform for managing jobs, candidates, evidence-based matching, skill gaps, and interview intelligence.

## Current implementation

This first slice establishes the application foundation:

- FastAPI backend with health, jobs, candidates, and matching modules.
- Typed Pydantic domain models.
- PostgreSQL repositories behind service interfaces.
- React + TypeScript + Vite frontend shell with dashboard, jobs, candidates, and matching views.
- Clear separation between API routes, application services, and domain models.

## Run locally

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend expects the API at `http://localhost:8000` by default.

## Database

Database credentials are loaded from `backend/.env`. Copy `backend/.env.example` when configuring another environment, then run `cd backend && alembic upgrade head` before starting the API. Never commit `.env` or place database credentials directly in source code.

