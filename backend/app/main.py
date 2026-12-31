from fastapi import FastAPI, Depends
from app.auth import router, authenticated
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import candidates, health, jobs, matching, resume_matching
from app.api.routes import applications
from app.core.config import settings
from app.db.session import engine

app = FastAPI(title="TalentIQ API", version="0.1.0", description="Recruitment intelligence platform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router,prefix="/api/v1")
app.include_router(applications.public, prefix="/api/v1")
app.include_router(applications.private, prefix="/api/v1")
app.include_router(health.router, prefix="/api/v1")
app.include_router(jobs.router, dependencies=[Depends(authenticated)], prefix="/api/v1")
app.include_router(candidates.router, dependencies=[Depends(authenticated)], prefix="/api/v1")
app.include_router(matching.router, dependencies=[Depends(authenticated)], prefix="/api/v1")
app.include_router(resume_matching.router, dependencies=[Depends(authenticated)], prefix="/api/v1")

@app.on_event("startup")
def validate_database_connection() -> None:
    with engine.connect():
        pass

