from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Dict, List
from sqlalchemy.orm import Session

from app.models import Examination, StressCheckIn, StudySession, Subject, Task, User


def _utc(dt):
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def compute_analytics(db: Session, user: User) -> Dict:
    now = datetime.now(timezone.utc)
    today = now.date()

    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user.id).all()}
    tasks = db.query(Task).filter(Task.user_id == user.id).all()
    sessions = db.query(StudySession).filter(StudySession.user_id == user.id).all()
    exams = db.query(Examination).filter(Examination.user_id == user.id).all()
    checkins = (
        db.query(StressCheckIn)
        .filter(StressCheckIn.user_id == user.id)
        .order_by(StressCheckIn.date.asc())
        .all()
    )

    # Task & Assignment stats
    total_tasks = len(tasks)
    completed_tasks = [t for t in tasks if t.status == "Completed"]
    overdue_tasks = [
        t for t in tasks
        if t.status != "Completed" and t.deadline and _utc(t.deadline) < now
    ]
    assignments = [t for t in tasks if t.category == "Assignments"]
    completed_assignments = [t for t in assignments if t.status == "Completed"]
    assignment_completion_rate = (
        round(len(completed_assignments) / len(assignments) * 100, 1) if assignments else 0.0
    )

    on_time_count = 0
    graded_done = 0
    for t in completed_tasks:
        if t.deadline and t.completed_at:
            graded_done += 1
            if _utc(t.completed_at) <= _utc(t.deadline):
                on_time_count += 1
    on_time_rate = round(on_time_count / graded_done * 100, 1) if graded_done else (100.0 if completed_tasks else 0.0)

    # Study sessions (focus hours)
    focus_sessions = [s for s in sessions if s.mode in ("pomodoro", "custom") and s.completed]
    total_focus_minutes = sum(s.actual_minutes for s in focus_sessions)
    total_study_hours = round(total_focus_minutes / 60.0, 1)

    # Daily / Weekly productivity series (last 7 days)
    weekly_series: List[Dict] = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        day_sessions = [
            s for s in focus_sessions
            if _utc(s.started_at).date() == d
        ]
        day_tasks_done = [
            t for t in completed_tasks
            if t.completed_at and _utc(t.completed_at).date() == d
        ]
        day_min = sum(s.actual_minutes for s in day_sessions)
        day_score = min(100, round(len(day_tasks_done) * 22 + day_min * 0.45))
        weekly_series.append(
            {
                "date": d.isoformat(),
                "day": d.strftime("%a"),
                "study_minutes": day_min,
                "study_hours": round(day_min / 60.0, 1),
                "tasks_completed": len(day_tasks_done),
                "productivity_score": day_score,
            }
        )

    # Monthly trend (last 4 weeks)
    monthly_series: List[Dict] = []
    for w in range(3, -1, -1):
        w_end = today - timedelta(days=w * 7)
        w_start = w_end - timedelta(days=6)
        w_sessions = [
            s for s in focus_sessions
            if w_start <= _utc(s.started_at).date() <= w_end
        ]
        w_done = [
            t for t in completed_tasks
            if t.completed_at and w_start <= _utc(t.completed_at).date() <= w_end
        ]
        w_min = sum(s.actual_minutes for s in w_sessions)
        monthly_series.append(
            {
                "label": f"Week {4 - w}",
                "range": f"{w_start.strftime('%b %d')}–{w_end.strftime('%b %d')}",
                "study_hours": round(w_min / 60.0, 1),
                "tasks_completed": len(w_done),
                "productivity_score": min(100, round(len(w_done) * 12 + (w_min / 60.0) * 8)),
            }
        )

    # Today's productivity score
    today_entry = weekly_series[-1] if weekly_series else {"productivity_score": 0, "tasks_completed": 0, "study_minutes": 0}
    daily_productivity = today_entry["productivity_score"]
    weekly_productivity = round(sum(d["productivity_score"] for d in weekly_series) / len(weekly_series), 1)
    monthly_productivity = round(sum(w["productivity_score"] for w in monthly_series) / len(monthly_series), 1)

    # Subject-wise study distribution
    subj_minutes = defaultdict(int)
    for s in focus_sessions:
        if s.subject_id and s.subject_id in subjects:
            subj_minutes[s.subject_id] += s.actual_minutes
    # Also blend in completed task time if no focus session logged for that subject
    for t in completed_tasks:
        if t.subject_id and t.subject_id in subjects and subj_minutes[t.subject_id] == 0:
            subj_minutes[t.subject_id] += t.estimated_minutes

    subject_distribution = [
        {
            "subject_id": sid,
            "name": subjects[sid].name,
            "code": subjects[sid].code or subjects[sid].name[:4].upper(),
            "color": subjects[sid].color,
            "minutes": mins,
            "hours": round(mins / 60.0, 1),
        }
        for sid, mins in sorted(subj_minutes.items(), key=lambda x: x[1], reverse=True)
    ]

    # Examination preparation progress
    exam_progress = []
    for ex in sorted(exams, key=lambda e: e.exam_date):
        topics = ex.topics or []
        done = sum(1 for tp in topics if tp.completed)
        pct = round(done / len(topics) * 100, 1) if topics else 0.0
        days_left = max(0, (_utc(ex.exam_date) - now).days)
        subj = subjects.get(ex.subject_id) if ex.subject_id else None
        exam_progress.append(
            {
                "exam_id": ex.id,
                "title": ex.title,
                "subject": subj.name if subj else ex.title,
                "color": subj.color if subj else "#6366F1",
                "completion_percent": pct,
                "completed_topics": done,
                "total_topics": len(topics),
                "days_remaining": days_left,
            }
        )

    # Well-being trend (last 7 check-ins)
    wellbeing_trend = [
        {
            "date": c.date.strftime("%b %d"),
            "stress": c.stress_level,
            "energy": c.energy_level,
            "sleep": c.sleep_hours,
        }
        for c in checkins[-7:]
    ]

    # Dynamic natural-language insights
    insights: List[str] = []
    week_done_total = sum(d["tasks_completed"] for d in weekly_series)
    week_planned_proxy = max(week_done_total, len([t for t in tasks if t.status != "Completed" and t.deadline and (_utc(t.deadline) - now).days <= 7]) + week_done_total)
    if week_planned_proxy > 0:
        insights.append(f"You completed {week_done_total} out of {week_planned_proxy} active weekly tasks.")
    if overdue_tasks:
        insights.append(f"You have {len(overdue_tasks)} overdue task(s)—prioritizing the shortest overdue item will restore momentum.")
    if exam_progress:
        strong = max(exam_progress, key=lambda x: x["completion_percent"])
        weak = min(exam_progress, key=lambda x: x["completion_percent"])
        if strong["exam_id"] != weak["exam_id"]:
            insights.append(
                f"Your {strong['subject']} preparation is progressing well ({strong['completion_percent']}%), "
                f"while {weak['subject']} syllabus needs attention ({weak['completion_percent']}% with {weak['days_remaining']} day(s) left)."
            )
        elif weak["completion_percent"] < 60:
            insights.append(
                f"{weak['subject']} is at {weak['completion_percent']}% completion with {weak['days_remaining']} day(s) left."
            )
    if total_study_hours > 0:
        insights.append(f"You have logged {total_study_hours} focused study hours across {len(focus_sessions)} session(s).")
    if not insights:
        insights.append("Start completing tasks or focus sessions to unlock personalized productivity insights.")

    return {
        "summary": {
            "daily_productivity": daily_productivity,
            "weekly_productivity": weekly_productivity,
            "monthly_productivity": monthly_productivity,
            "total_study_hours": total_study_hours,
            "completed_focus_sessions": len(focus_sessions),
            "assignment_completion_rate": assignment_completion_rate,
            "on_time_submission_rate": on_time_rate,
            "total_tasks": total_tasks,
            "completed_tasks": len(completed_tasks),
            "pending_tasks": total_tasks - len(completed_tasks),
            "overdue_tasks": len(overdue_tasks),
            "tasks_completed_today": today_entry["tasks_completed"],
            "focus_minutes_today": today_entry["study_minutes"],
        },
        "weekly_series": weekly_series,
        "monthly_series": monthly_series,
        "subject_distribution": subject_distribution,
        "exam_progress": exam_progress,
        "wellbeing_trend": wellbeing_trend,
        "insights": insights,
    }
