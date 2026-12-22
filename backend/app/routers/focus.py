from datetime import datetime, timedelta, timezone
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import StudySession, Subject, Task, User
from app.schemas import StudySessionCreate, StudySessionOut
from app.services.notifications import sync_notifications
from app.services.recommendation import compute_recommendations

router = APIRouter(prefix="/api/focus", tags=["Focus Mode & Study Sessions"])


def _utc(dt):
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@router.get("/sessions")
def list_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = (
        db.query(StudySession)
        .filter(StudySession.user_id == current_user.id)
        .order_by(StudySession.started_at.desc())
        .limit(50)
        .all()
    )
    tasks_map = {t.id: t for t in db.query(Task).filter(Task.user_id == current_user.id).all()}
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}

    now = datetime.now(timezone.utc)
    focus_only = [s for s in sessions if s.mode in ("pomodoro", "custom") and s.completed]
    today_count = sum(1 for s in focus_only if _utc(s.started_at).date() == now.date())
    total_minutes = sum(s.actual_minutes for s in focus_only)

    items = [
        StudySessionOut(
            id=s.id,
            task_id=s.task_id,
            task_title=tasks_map[s.task_id].title if s.task_id and s.task_id in tasks_map else None,
            subject_id=s.subject_id,
            subject_name=subjects_map[s.subject_id].name if s.subject_id and s.subject_id in subjects_map else None,
            mode=s.mode,
            planned_minutes=s.planned_minutes,
            actual_minutes=s.actual_minutes,
            completed=s.completed,
            started_at=s.started_at,
            ended_at=s.ended_at,
            notes=s.notes or "",
        ).model_dump()
        for s in sessions
    ]

    return {
        "stats": {
            "completed_sessions": len(focus_only),
            "total_focused_hours": round(total_minutes / 60.0, 1),
            "total_focused_minutes": total_minutes,
            "today_sessions": today_count,
            "daily_goal_sessions": current_user.daily_focus_goal_sessions or 4,
        },
        "sessions": items,
    }


@router.post("/sessions", response_model=StudySessionOut, status_code=status.HTTP_201_CREATED)
def log_session(
    payload: StudySessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    started = now - timedelta(minutes=payload.actual_minutes)
    subject_id = payload.subject_id

    task = None
    if payload.task_id:
        task = db.query(Task).filter(Task.id == payload.task_id, Task.user_id == current_user.id).first()
        if task:
            subject_id = subject_id or task.subject_id
            if payload.new_task_progress is not None:
                task.progress_percent = payload.new_task_progress
                if payload.new_task_progress >= 100:
                    task.status = "Completed"
                    task.completed_at = now
                elif payload.new_task_progress > 0 and task.status == "Not Started":
                    task.status = "In Progress"

    session = StudySession(
        user_id=current_user.id,
        task_id=task.id if task else None,
        subject_id=subject_id,
        mode=payload.mode or "pomodoro",
        planned_minutes=payload.planned_minutes,
        actual_minutes=payload.actual_minutes,
        completed=bool(payload.completed),
        started_at=started,
        ended_at=now,
        notes=(payload.notes or "").strip(),
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    compute_recommendations(db, current_user)
    sync_notifications(db, current_user)

    subj = db.query(Subject).filter(Subject.id == subject_id).first() if subject_id else None
    return StudySessionOut(
        id=session.id,
        task_id=session.task_id,
        task_title=task.title if task else None,
        subject_id=session.subject_id,
        subject_name=subj.name if subj else None,
        mode=session.mode,
        planned_minutes=session.planned_minutes,
        actual_minutes=session.actual_minutes,
        completed=session.completed,
        started_at=session.started_at,
        ended_at=session.ended_at,
        notes=session.notes or "",
    )
