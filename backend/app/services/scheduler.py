import json
from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Optional
from sqlalchemy.orm import Session

from app.models import AvailabilityConfig, DailySchedule, Examination, Subject, Task, User
from app.services.recommendation import compute_recommendations


def _to_minutes(hhmm: str) -> int:
    h, m = map(int, hhmm.split(":"))
    return h * 60 + m


def _to_hhmm(minutes: int) -> str:
    minutes = max(0, min(23 * 60 + 59, minutes))
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _overlaps(s1: int, e1: int, s2: int, e2: int) -> bool:
    return s1 < e2 and s2 < e1


def generate_daily_schedule(
    db: Session,
    user: User,
    target_date: date,
    replace_existing: bool = True,
) -> List[DailySchedule]:
    """
    Generate a realistic, break-aware daily study schedule using:
      - User's saved AvailabilityConfig (or sensible defaults)
      - Fixed commitments
      - Ranked tasks from the recommendation engine
      - Upcoming exam topics when needed
      - Realistic break intervals (never back-to-back marathon overload)
    """
    config = (
        db.query(AvailabilityConfig)
        .filter(AvailabilityConfig.user_id == user.id, AvailabilityConfig.date == target_date)
        .first()
    )

    start_min = _to_minutes(config.start_hour if config else "09:00")
    end_min = _to_minutes(config.end_hour if config else "21:00")
    max_study_minutes = config.available_minutes if config else (user.daily_available_minutes or 240)
    include_breaks = config.include_breaks if config else True
    commitments = []
    if config and config.fixed_commitments_json:
        try:
            commitments = json.loads(config.fixed_commitments_json)
        except Exception:
            commitments = []

    if replace_existing:
        db.query(DailySchedule).filter(
            DailySchedule.user_id == user.id,
            DailySchedule.date == target_date,
            DailySchedule.is_ai_generated == True,
        ).delete()
        db.commit()

    # Collect occupied intervals (fixed commitments + manually kept blocks)
    occupied: List[tuple] = []
    created_blocks: List[DailySchedule] = []

    for c in commitments:
        cs = _to_minutes(c["start_time"])
        ce = _to_minutes(c["end_time"])
        if ce > cs:
            occupied.append((cs, ce))
            if replace_existing:
                block = DailySchedule(
                    user_id=user.id,
                    date=target_date,
                    title=c["title"],
                    block_type="commitment",
                    start_time=_to_hhmm(cs),
                    end_time=_to_hhmm(ce),
                    duration_minutes=ce - cs,
                    priority="High",
                    is_ai_generated=True,
                    notes="Fixed commitment",
                )
                db.add(block)
                created_blocks.append(block)

    existing_manual = (
        db.query(DailySchedule)
        .filter(DailySchedule.user_id == user.id, DailySchedule.date == target_date)
        .all()
    )
    for m in existing_manual:
        occupied.append((_to_minutes(m.start_time), _to_minutes(m.end_time)))

    # Get prioritized tasks
    recs = compute_recommendations(db, user, available_minutes=max_study_minutes)
    queue = list(recs["all_ranked"])

    # Also find high-priority uncompleted exam syllabus topics if slots remain
    now = datetime.now(timezone.utc)
    upcoming_exams = (
        db.query(Examination)
        .filter(Examination.user_id == user.id)
        .order_by(Examination.exam_date.asc())
        .all()
    )

    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user.id).all()}

    def find_next_free_slot(cursor: int, duration: int) -> Optional[int]:
        t = cursor
        while t + duration <= end_min:
            conflict = False
            for os_, oe_ in occupied:
                if _overlaps(t, t + duration, os_, oe_):
                    t = oe_
                    conflict = True
                    break
            if not conflict:
                return t
        return None

    study_used = 0
    cursor = start_min
    session_cap = 50 if user.current_energy_level >= 3 else 35
    break_len = max(10, user.short_break_minutes or 10)
    queue_idx = 0

    # Place task blocks
    while study_used < max_study_minutes and queue_idx < len(queue):
        item = queue[queue_idx]
        queue_idx += 1
        remaining_budget = max_study_minutes - study_used
        duration = min(item["remaining_minutes"], session_cap, remaining_budget)
        if duration < 20:
            if remaining_budget >= 20:
                duration = 20
            else:
                break

        slot = find_next_free_slot(cursor, duration)
        if slot is None:
            break

        btype = "exam_prep" if item["category"] == "Exam preparation" else "study"
        block = DailySchedule(
            user_id=user.id,
            task_id=item["task_id"],
            subject_id=item["subject_id"],
            date=target_date,
            title=item["title"],
            block_type=btype,
            start_time=_to_hhmm(slot),
            end_time=_to_hhmm(slot + duration),
            duration_minutes=duration,
            priority=item["priority"],
            is_ai_generated=True,
            notes=item["why_important"],
        )
        db.add(block)
        created_blocks.append(block)
        occupied.append((slot, slot + duration))
        study_used += duration
        cursor = slot + duration

        # Schedule a realistic break between study sessions
        if include_breaks and study_used < max_study_minutes and cursor + break_len <= end_min:
            b_slot = find_next_free_slot(cursor, break_len)
            if b_slot is not None and b_slot == cursor:
                brk = DailySchedule(
                    user_id=user.id,
                    date=target_date,
                    title="Short Recharge Break",
                    block_type="break",
                    start_time=_to_hhmm(b_slot),
                    end_time=_to_hhmm(b_slot + break_len),
                    duration_minutes=break_len,
                    priority="Low",
                    is_ai_generated=True,
                    notes="Hydrate, stretch, and rest your eyes.",
                )
                db.add(brk)
                created_blocks.append(brk)
                occupied.append((b_slot, b_slot + break_len))
                cursor = b_slot + break_len

    # Fill leftover capacity with exam syllabus revision topics if available
    if study_used + 30 <= max_study_minutes:
        for exam in upcoming_exams:
            ed = exam.exam_date if exam.exam_date.tzinfo else exam.exam_date.replace(tzinfo=timezone.utc)
            if (ed - now).days < -1:
                continue
            incomplete = [tp for tp in exam.topics if not tp.completed]
            for tp in incomplete[:2]:
                if study_used + 30 > max_study_minutes:
                    break
                dur = min(45, max_study_minutes - study_used)
                slot = find_next_free_slot(cursor, dur)
                if slot is None:
                    break
                subj = subjects.get(exam.subject_id) if exam.subject_id else None
                block = DailySchedule(
                    user_id=user.id,
                    subject_id=exam.subject_id,
                    date=target_date,
                    title=f"Revise: {tp.title} ({subj.code or subj.name if subj else exam.title})",
                    block_type="exam_prep",
                    start_time=_to_hhmm(slot),
                    end_time=_to_hhmm(slot + dur),
                    duration_minutes=dur,
                    priority="High" if tp.importance == "High" else "Medium",
                    is_ai_generated=True,
                    notes=f"{exam.title} · {tp.unit_name} · Difficulty: {tp.difficulty}",
                )
                db.add(block)
                created_blocks.append(block)
                occupied.append((slot, slot + dur))
                study_used += dur
                cursor = slot + dur + (break_len if include_breaks else 0)

    db.commit()
    return (
        db.query(DailySchedule)
        .filter(DailySchedule.user_id == user.id, DailySchedule.date == target_date)
        .order_by(DailySchedule.start_time.asc())
        .all()
    )
