from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models import Examination, Notification, StudySession, Task, User


def _utc(dt):
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def sync_notifications(db: Session, user: User) -> None:
    """
    Generate deduplicated in-app reminders based on real student data:
      - Overdue tasks
      - Assignments/tasks due within 48 hours
      - Exams within 7 days
      - Daily focus goal progress
    """
    now = datetime.now(timezone.utc)
    today_key = now.date().isoformat()

    def ensure(dedup_key: str, title: str, message: str, category: str, severity: str, link: str):
        exists = (
            db.query(Notification)
            .filter(Notification.user_id == user.id, Notification.dedup_key == dedup_key)
            .first()
        )
        if not exists:
            db.add(
                Notification(
                    user_id=user.id,
                    title=title,
                    message=message,
                    category=category,
                    severity=severity,
                    link=link,
                    dedup_key=dedup_key,
                )
            )

    tasks = db.query(Task).filter(Task.user_id == user.id, Task.status != "Completed").all()
    for t in tasks:
        if not t.deadline:
            continue
        dl = _utc(t.deadline)
        hours = (dl - now).total_seconds() / 3600.0
        if hours < 0:
            ensure(
                f"overdue-{t.id}-{today_key}",
                f"Overdue: {t.title}",
                f"This {t.category.lower()} task passed its deadline. Tackle it first or reschedule realistically.",
                "overdue",
                "urgent",
                "/tasks",
            )
        elif hours <= 48:
            ensure(
                f"due-{t.id}-{today_key}",
                f"Upcoming Deadline: {t.title}",
                f"Due in approximately {max(1, round(hours))} hour(s). Recommended priority: {t.priority}.",
                "deadline",
                "warning",
                "/assignments" if t.category == "Assignments" else "/tasks",
            )

    exams = db.query(Examination).filter(Examination.user_id == user.id).all()
    for ex in exams:
        days = (_utc(ex.exam_date) - now).days
        if 0 <= days <= 7:
            topics = ex.topics or []
            pct = round(sum(1 for tp in topics if tp.completed) / len(topics) * 100) if topics else 0
            ensure(
                f"exam-{ex.id}-{today_key}",
                f"Exam in {days} day(s): {ex.title}",
                f"Current syllabus completion is {pct}%. Prioritize unfinished high-importance topics.",
                "exam",
                "warning" if days > 3 else "urgent",
                "/exams",
            )

    today_sessions = (
        db.query(StudySession)
        .filter(
            StudySession.user_id == user.id,
            StudySession.completed == True,
            StudySession.mode.in_(["pomodoro", "custom"]),
        )
        .all()
    )
    done_today = sum(1 for s in today_sessions if _utc(s.started_at).date() == now.date())
    goal = user.daily_focus_goal_sessions or 4
    if done_today == 0:
        ensure(
            f"goal-start-{today_key}",
            "Daily Focus Goal",
            f"Complete {goal} focused study sessions today to stay on track with your plan.",
            "goal",
            "info",
            "/focus",
        )
    elif done_today >= goal:
        ensure(
            f"goal-hit-{today_key}",
            "Daily Focus Goal Achieved!",
            f"Great work! You completed {done_today} focus session(s) today.",
            "goal",
            "success",
            "/focus",
        )

    db.commit()
