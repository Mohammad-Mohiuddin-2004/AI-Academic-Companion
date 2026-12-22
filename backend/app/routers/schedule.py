import json
from datetime import date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import AvailabilityConfig, DailySchedule, Subject, User
from app.schemas import AvailabilityUpsert, ScheduleBlockCreate, ScheduleBlockOut, ScheduleBlockUpdate
from app.services.scheduler import generate_daily_schedule

router = APIRouter(prefix="/api/schedule", tags=["Smart Schedule"])


def _calc_duration(start_time: str, end_time: str) -> int:
    try:
        sh, sm = map(int, start_time.split(":"))
        eh, em = map(int, end_time.split(":"))
        return max(5, (eh * 60 + em) - (sh * 60 + sm))
    except Exception:
        return 45


def _serialize_block(block: DailySchedule, subjects_map: dict) -> ScheduleBlockOut:
    subj = subjects_map.get(block.subject_id) if block.subject_id else None
    return ScheduleBlockOut(
        id=block.id,
        task_id=block.task_id,
        subject_id=block.subject_id,
        subject_name=subj.name if subj else None,
        subject_color=subj.color if subj else None,
        date=block.date,
        title=block.title,
        block_type=block.block_type,
        start_time=block.start_time,
        end_time=block.end_time,
        duration_minutes=block.duration_minutes,
        priority=block.priority,
        completed=block.completed,
        is_ai_generated=block.is_ai_generated,
        notes=block.notes or "",
    )


@router.get("", response_model=List[ScheduleBlockOut])
def get_schedule(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not start_date:
        start_date = date.today()
    if not end_date:
        end_date = start_date

    blocks = (
        db.query(DailySchedule)
        .filter(
            DailySchedule.user_id == current_user.id,
            DailySchedule.date >= start_date,
            DailySchedule.date <= end_date,
        )
        .order_by(DailySchedule.date.asc(), DailySchedule.start_time.asc())
        .all()
    )
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return [_serialize_block(b, subjects_map) for b in blocks]


@router.get("/availability")
def get_availability(
    target_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    d = target_date or date.today()
    cfg = (
        db.query(AvailabilityConfig)
        .filter(AvailabilityConfig.user_id == current_user.id, AvailabilityConfig.date == d)
        .first()
    )
    if not cfg:
        return {
            "date": d.isoformat(),
            "start_hour": "09:00",
            "end_hour": "21:00",
            "available_minutes": current_user.daily_available_minutes or 240,
            "include_breaks": True,
            "fixed_commitments": [],
        }
    return {
        "date": cfg.date.isoformat(),
        "start_hour": cfg.start_hour,
        "end_hour": cfg.end_hour,
        "available_minutes": cfg.available_minutes,
        "include_breaks": cfg.include_breaks,
        "fixed_commitments": json.loads(cfg.fixed_commitments_json or "[]"),
    }


@router.put("/availability")
def upsert_availability(
    payload: AvailabilityUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cfg = (
        db.query(AvailabilityConfig)
        .filter(AvailabilityConfig.user_id == current_user.id, AvailabilityConfig.date == payload.date)
        .first()
    )
    commitments_str = json.dumps([c.model_dump() for c in payload.fixed_commitments])
    if cfg:
        cfg.start_hour = payload.start_hour
        cfg.end_hour = payload.end_hour
        cfg.available_minutes = payload.available_minutes
        cfg.include_breaks = payload.include_breaks
        cfg.fixed_commitments_json = commitments_str
    else:
        cfg = AvailabilityConfig(
            user_id=current_user.id,
            date=payload.date,
            start_hour=payload.start_hour,
            end_hour=payload.end_hour,
            available_minutes=payload.available_minutes,
            include_breaks=payload.include_breaks,
            fixed_commitments_json=commitments_str,
        )
        db.add(cfg)

    current_user.daily_available_minutes = payload.available_minutes
    db.commit()
    return {
        "date": payload.date.isoformat(),
        "start_hour": payload.start_hour,
        "end_hour": payload.end_hour,
        "available_minutes": payload.available_minutes,
        "include_breaks": payload.include_breaks,
        "fixed_commitments": [c.model_dump() for c in payload.fixed_commitments],
    }


@router.post("/generate", response_model=List[ScheduleBlockOut])
def generate_schedule(
    target_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    d = target_date or date.today()
    blocks = generate_daily_schedule(db, current_user, d, replace_existing=True)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return [_serialize_block(b, subjects_map) for b in blocks]


@router.post("", response_model=ScheduleBlockOut, status_code=status.HTTP_201_CREATED)
def create_block(
    payload: ScheduleBlockCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dur = payload.duration_minutes or _calc_duration(payload.start_time, payload.end_time)
    block = DailySchedule(
        user_id=current_user.id,
        task_id=payload.task_id,
        subject_id=payload.subject_id,
        date=payload.date,
        title=payload.title.strip(),
        block_type=payload.block_type or "study",
        start_time=payload.start_time,
        end_time=payload.end_time,
        duration_minutes=dur,
        priority=payload.priority or "Medium",
        completed=bool(payload.completed),
        is_ai_generated=False,
        notes=payload.notes or "",
    )
    db.add(block)
    db.commit()
    db.refresh(block)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_block(block, subjects_map)


@router.put("/{block_id}", response_model=ScheduleBlockOut)
def update_block(
    block_id: int,
    payload: ScheduleBlockUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    block = db.query(DailySchedule).filter(DailySchedule.id == block_id, DailySchedule.user_id == current_user.id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Schedule block not found.")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(block, k, v)
    if "start_time" in data or "end_time" in data:
        block.duration_minutes = _calc_duration(block.start_time, block.end_time)
    db.commit()
    db.refresh(block)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_block(block, subjects_map)


@router.delete("/{block_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_block(
    block_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    block = db.query(DailySchedule).filter(DailySchedule.id == block_id, DailySchedule.user_id == current_user.id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Schedule block not found.")
    db.delete(block)
    db.commit()
