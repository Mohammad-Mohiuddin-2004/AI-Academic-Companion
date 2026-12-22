from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    analytics,
    auth,
    chat,
    dashboard,
    exams,
    focus,
    notifications,
    schedule,
    subjects,
    tasks,
    wellbeing,
)
from app.seed import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "REST API for AI Academic Companion — an intelligent student life management platform "
        "with JWT authentication, smart task prioritization, scheduling, exam prep, focus tracking, "
        "well-being check-ins, analytics, and contextual AI chatbot assistance."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(subjects.router)
app.include_router(dashboard.router)
app.include_router(tasks.router)
app.include_router(exams.router)
app.include_router(schedule.router)
app.include_router(focus.router)
app.include_router(wellbeing.router)
app.include_router(analytics.router)
app.include_router(chat.router)
app.include_router(notifications.router)


@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running",
        "ai_provider": settings.active_ai_provider(),
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "ai_provider": settings.active_ai_provider()}
