from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Examination, Notification, Subject, Task, User
from app.services.analytics import compute_analytics
from app.services.notifications import sync_notifications
from app.services.recommendation import compute_recommendations

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard & Recommendations"])


def _utc(dt):
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@router.get("")
def get_dashboard(
    available_minutes: Optional[int] = Query(None, ge=15, le=960),
    energy_level: Optional[int] = Query(None, ge=1, le=5),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sync_notifications(db, current_user)
    recs = compute_recommendations(db, current_user, available_minutes, energy_level)
    analytics = compute_analytics(db, current_user)
    now = datetime.now(timezone.utc)

    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    all_tasks = db.query(Task).filter(Task.user_id == current_user.id).all()

    pending_assignments = sum(
        1 for t in all_tasks if t.category == "Assignments" and t.status != "Completed"
    )
    upcoming_exams_rows = (
        db.query(Examination)
        .filter(Examination.user_id == current_user.id)
        .order_by(Examination.exam_date.asc())
        .all()
    )
    upcoming_exams = []
    for ex in upcoming_exams_rows:
        days = max(0, (_utc(ex.exam_date) - now).days)
        if (_utc(ex.exam_date) - now).total_seconds() >= -86400:
            topics = ex.topics or []
            pct = round(sum(1 for tp in topics if tp.completed) / len(topics) * 100, 1) if topics else 0.0
            subj = subjects_map.get(ex.subject_id) if ex.subject_id else None
            upcoming_exams.append(
                {
                    "id": ex.id,
                    "title": ex.title,
                    "subject_name": subj.name if subj else "General",
                    "subject_color": subj.color if subj else "#6366F1",
                    "exam_date": ex.exam_date.isoformat(),
                    "days_remaining": days,
                    "completion_percent": pct,
                }
            )

    # Upcoming deadlines list
    upcoming_deadlines = [
        {
            "id": t.id,
            "title": t.title,
            "category": t.category,
            "priority": t.priority,
            "status": t.status,
            "progress_percent": t.progress_percent or 0,
            "deadline": t.deadline.isoformat(),
            "is_overdue": _utc(t.deadline) < now,
            "subject_name": subjects_map[t.subject_id].name if t.subject_id and t.subject_id in subjects_map else "General",
            "subject_color": subjects_map[t.subject_id].color if t.subject_id and t.subject_id in subjects_map else "#6366F1",
        }
        for t in sorted(
            [x for x in all_tasks if x.status != "Completed" and x.deadline],
            key=lambda x: _utc(x.deadline),
        )[:6]
    ]

    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)
        .count()
    )

    return {
        "welcome_name": current_user.full_name.split()[0],
        "current_date": now.strftime("%A, %B %d, %Y"),
        "stats": {
            "productivity_score": analytics["summary"]["daily_productivity"],
            "pending_assignments": pending_assignments,
            "upcoming_exams_count": len(upcoming_exams),
            "tasks_completed_today": analytics["summary"]["tasks_completed_today"],
            "overdue_tasks": analytics["summary"]["overdue_tasks"],
            "available_study_minutes": recs["available_minutes"],
            "academic_workload": recs["workload_level"],
            "pending_tasks": analytics["summary"]["pending_tasks"],
            "unread_notifications": unread_count,
        },
        "recommendations": recs,
        "weekly_productivity": analytics["weekly_series"],
        "upcoming_deadlines": upcoming_deadlines,
        "upcoming_exams": upcoming_exams[:4],
        "insights": analytics["insights"],
    }


@router.get("/recommendations")
def get_recommendations_only(
    available_minutes: Optional[int] = Query(None, ge=15, le=960),
    energy_level: Optional[int] = Query(None, ge=1, le=5),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return compute_recommendations(db, current_user, available_minutes, energy_level)
