from datetime import datetime, timezone
from typing import Dict, List, Optional
from sqlalchemy.orm import Session

from app.models import Examination, StressCheckIn, Subject, Task, User

PRIORITY_WEIGHT = {"Critical": 1.0, "High": 0.82, "Medium": 0.55, "Low": 0.30}
DIFFICULTY_WEIGHT = {"Difficult": 1.0, "Medium": 0.65, "Easy": 0.35}


def _to_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_recommendations(
    db: Session,
    user: User,
    available_minutes: Optional[int] = None,
    energy_level: Optional[int] = None,
) -> Dict:
    """
    Transparent, multi-factor academic priority scoring engine.
    Evaluates:
      1. Upcoming deadlines
      2. Examination dates (subject-linked exam urgency)
      3. Task importance / priority
      4. Task difficulty
      5. Estimated completion time vs available time
      6. Current student energy level
      7. Available study time
      8. Pending workload
      9. Previously completed tasks (momentum & progress)
      10. Student preferences (preferred study time, focus session length)
    """
    now = datetime.now(timezone.utc)
    avail = available_minutes if available_minutes is not None else (user.daily_available_minutes or 240)
    energy = energy_level if energy_level is not None else (user.current_energy_level or 3)

    # Check latest well-being condition if user hasn't explicitly overridden energy
    latest_checkin = (
        db.query(StressCheckIn)
        .filter(StressCheckIn.user_id == user.id)
        .order_by(StressCheckIn.created_at.desc())
        .first()
    )
    condition = latest_checkin.condition if latest_checkin else "Feeling productive"

    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user.id).all()}
    all_tasks = db.query(Task).filter(Task.user_id == user.id).all()
    pending_tasks = [t for t in all_tasks if t.status != "Completed"]
    completed_count = sum(1 for t in all_tasks if t.status == "Completed")

    exams = db.query(Examination).filter(Examination.user_id == user.id).all()
    # Map subject_id -> closest upcoming exam days & completion %
    subject_exam_info: Dict[int, Dict] = {}
    for exam in exams:
        edate = _to_utc(exam.exam_date)
        days_left = (edate - now).total_seconds() / 86400.0
        if days_left < -1:
            continue
        topics = exam.topics or []
        comp_pct = (sum(1 for tp in topics if tp.completed) / len(topics) * 100.0) if topics else 0.0
        if exam.subject_id:
            prev = subject_exam_info.get(exam.subject_id)
            if prev is None or days_left < prev["days_left"]:
                subject_exam_info[exam.subject_id] = {
                    "exam_title": exam.title,
                    "days_left": max(0.0, days_left),
                    "completion_percent": comp_pct,
                }

    total_pending_minutes = sum(
        max(10, int(t.estimated_minutes * (1 - (t.progress_percent or 0) / 100.0)))
        for t in pending_tasks
    )
    workload_ratio = total_pending_minutes / max(avail, 60)

    scored_items: List[Dict] = []

    for task in pending_tasks:
        dl = _to_utc(task.deadline)
        hours_left = (dl - now).total_seconds() / 3600.0 if dl else 24 * 14
        days_left = hours_left / 24.0
        remaining_minutes = max(
            10,
            int(task.estimated_minutes * (1 - (task.progress_percent or 0) / 100.0)),
        )

        # 1. Deadline urgency (0 - 35 pts)
        if dl is None:
            deadline_score = 8.0
        elif hours_left < 0:
            deadline_score = 35.0
        elif hours_left <= 24:
            deadline_score = 32.0
        elif hours_left <= 48:
            deadline_score = 27.0
        elif days_left <= 4:
            deadline_score = 22.0
        elif days_left <= 7:
            deadline_score = 16.0
        elif days_left <= 14:
            deadline_score = 10.0
        else:
            deadline_score = 5.0

        # 2. Exam proximity boost (0 - 18 pts)
        exam_score = 0.0
        exam_note = None
        if task.subject_id and task.subject_id in subject_exam_info:
            ex = subject_exam_info[task.subject_id]
            d = ex["days_left"]
            if d <= 3:
                exam_score = 18.0
            elif d <= 7:
                exam_score = 13.0
            elif d <= 14:
                exam_score = 7.0
            if ex["completion_percent"] < 50:
                exam_score = min(18.0, exam_score + 4.0)
            exam_note = f"{ex['exam_title']} in {max(0, round(d))} day(s) ({round(ex['completion_percent'])}% syllabus done)"
        elif task.category == "Exam preparation":
            exam_score = 10.0

        # 3. Importance / Priority (0 - 18 pts)
        importance_score = PRIORITY_WEIGHT.get(task.priority, 0.55) * 18.0

        # 4. Difficulty + Energy match (0 - 12 pts)
        diff_w = DIFFICULTY_WEIGHT.get(task.difficulty, 0.65)
        if energy >= 4:
            # High energy is ideal for tackling difficult tasks
            energy_fit_score = diff_w * 12.0
        elif energy == 3:
            energy_fit_score = (1.0 - abs(diff_w - 0.65)) * 11.0
        else:
            # Low energy favors easy/medium quick wins
            energy_fit_score = (1.1 - diff_w) * 11.0

        # 5. Time fit vs available window (0 - 10 pts)
        if remaining_minutes <= avail:
            time_fit_score = 10.0 if remaining_minutes <= max(45, avail * 0.6) else 7.5
        else:
            time_fit_score = 4.0  # Needs slicing into a focused session

        # 6. Momentum / Progress bonus (0 - 7 pts)
        momentum_score = 0.0
        if task.status == "In Progress" or (task.progress_percent or 0) > 0:
            momentum_score += 5.0
        if completed_count > 0 and task.difficulty == "Easy" and condition in ("Feeling unmotivated", "Feeling overwhelmed"):
            momentum_score += 2.0

        total_score = round(
            min(100.0, deadline_score + exam_score + importance_score + energy_fit_score + time_fit_score + momentum_score),
            1,
        )

        # Persist score on task for fast sorting
        task.ai_priority_score = total_score

        # Recommended session duration
        if condition in ("Feeling overwhelmed", "Feeling unmotivated") and energy <= 2:
            rec_minutes = min(20, remaining_minutes, avail)
        elif remaining_minutes <= avail:
            rec_minutes = min(remaining_minutes, max(25, min(90, avail)))
        else:
            rec_minutes = max(25, min(50, avail))

        # Tier assignment
        if total_score >= 68 or (dl is not None and hours_left <= 24):
            tier = "Must Do Now"
        elif total_score >= 46:
            tier = "Recommended Next"
        else:
            tier = "Can Be Postponed"

        # Build human-readable explanations
        reasons = []
        if dl is not None:
            if hours_left < 0:
                reasons.append(f"Overdue by {max(1, abs(round(hours_left)))} hour(s)")
            elif hours_left <= 24:
                reasons.append("Due within 24 hours")
            elif days_left <= 3:
                reasons.append(f"Deadline is in {max(1, round(days_left))} day(s)")
            else:
                reasons.append(f"Due in {round(days_left)} days")
        if exam_note:
            reasons.append(exam_note)
        if task.priority in ("Critical", "High"):
            reasons.append(f"Marked {task.priority} priority")
        if energy <= 2 and task.difficulty == "Easy":
            reasons.append("Good low-energy match to keep momentum")
        elif energy >= 4 and task.difficulty == "Difficult":
            reasons.append("Great time to tackle a harder topic while energy is high")
        if task.status == "In Progress":
            reasons.append(f"Already {task.progress_percent}% done—finishing builds momentum")

        why_important = ". ".join(reasons) + "." if reasons else "Helps balance your upcoming academic workload."

        if dl is not None and hours_left < 0:
            if_postponed = "Delaying further increases penalty risk and compounds pressure on your other deadlines."
        elif dl is not None and hours_left <= 48:
            if_postponed = "Postponing risks missing the deadline or rushing quality under last-minute stress."
        elif exam_note:
            if_postponed = f"Deferring compresses revision time for {subject_exam_info[task.subject_id]['exam_title']}."
        else:
            if_postponed = "Safe to shift slightly if needed, though completing earlier keeps workload balanced."

        subject = subjects.get(task.subject_id) if task.subject_id else None

        scored_items.append(
            {
                "task_id": task.id,
                "title": task.title,
                "subject_id": task.subject_id,
                "subject_name": subject.name if subject else "General",
                "subject_color": subject.color if subject else "#6366F1",
                "category": task.category,
                "priority": task.priority,
                "difficulty": task.difficulty,
                "status": task.status,
                "progress_percent": task.progress_percent or 0,
                "deadline": task.deadline.isoformat() if task.deadline else None,
                "is_overdue": dl is not None and hours_left < 0,
                "estimated_minutes": task.estimated_minutes,
                "remaining_minutes": remaining_minutes,
                "recommended_minutes": int(max(15, rec_minutes)),
                "score": total_score,
                "tier": tier,
                "score_breakdown": {
                    "deadline_urgency": round(deadline_score, 1),
                    "exam_proximity": round(exam_score, 1),
                    "importance": round(importance_score, 1),
                    "energy_match": round(energy_fit_score, 1),
                    "time_fit": round(time_fit_score, 1),
                    "momentum": round(momentum_score, 1),
                },
                "why_important": why_important,
                "if_postponed": if_postponed,
            }
        )

    db.commit()

    scored_items.sort(key=lambda x: x["score"], reverse=True)

    must_do = [i for i in scored_items if i["tier"] == "Must Do Now"]
    recommended_next = [i for i in scored_items if i["tier"] == "Recommended Next"]
    can_postpone = [i for i in scored_items if i["tier"] == "Can Be Postponed"]

    # Build the prominent "What Should I Do Right Now?" narrative
    top_task = scored_items[0] if scored_items else None
    second_task = scored_items[1] if len(scored_items) > 1 else None

    if top_task:
        first_min = top_task["recommended_minutes"]
        leftover = max(0, avail - first_min)
        if second_task and leftover >= 25:
            second_min = min(second_task["recommended_minutes"], max(20, leftover - 10))
            narrative = (
                f"You have {avail} minutes available. Start with {first_min} minutes on "
                f"\"{top_task['title']}\" ({top_task['subject_name']}), take a short break, "
                f"then spend {second_min} minutes on \"{second_task['title']}\"."
            )
            after_text = f"Take a 5–10 min break, then move to \"{second_task['title']}\" ({second_min} min)."
        else:
            narrative = (
                f"You have {avail} minutes available. Focus on \"{top_task['title']}\" "
                f"({top_task['subject_name']}) for {first_min} minutes. {top_task['why_important']}"
            )
            after_text = "Log your progress, take a brief rest, and review your updated priorities."

        if condition in ("Feeling stressed", "Feeling overwhelmed"):
            narrative += " Keep the step small—completing one focused block reduces stress fastest."
    else:
        narrative = "You're all caught up! No pending tasks right now. Consider adding upcoming exam topics or reviewing notes."
        after_text = "Enjoy a guilt-free break or plan next week's academic goals."

    return {
        "available_minutes": avail,
        "energy_level": energy,
        "condition": condition,
        "workload_level": (
            "Heavy" if workload_ratio > 2.2 else ("Moderate" if workload_ratio > 1.1 else "Light")
        ),
        "total_pending_minutes": total_pending_minutes,
        "right_now": {
            "narrative": narrative,
            "primary_task": top_task,
            "next_task": second_task,
            "what_next": after_text,
        },
        "must_do_now": must_do,
        "recommended_next": recommended_next,
        "can_be_postponed": can_postpone,
        "all_ranked": scored_items,
    }
