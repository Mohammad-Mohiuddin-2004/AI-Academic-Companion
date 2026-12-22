from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Examination, Subject, SyllabusTopic, User
from app.schemas import (
    ExamCreate,
    ExamOut,
    ExamUpdate,
    SyllabusTopicCreate,
    SyllabusTopicOut,
    SyllabusTopicUpdate,
)
from app.services.ai_service import generate_exam_strategy
from app.services.recommendation import compute_recommendations

router = APIRouter(prefix="/api/exams", tags=["Examinations"])


def _utc(dt):
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _serialize_exam(exam: Examination, subjects_map: dict) -> ExamOut:
    now = datetime.now(timezone.utc)
    days_remaining = max(0, (_utc(exam.exam_date) - now).days)
    topics = exam.topics or []
    done = sum(1 for t in topics if t.completed)
    pct = round(done / len(topics) * 100, 1) if topics else 0.0
    needs_attention = (days_remaining <= 7 and pct < 65) or (days_remaining <= 3 and pct < 85)
    subj = subjects_map.get(exam.subject_id) if exam.subject_id else None
    return ExamOut(
        id=exam.id,
        subject_id=exam.subject_id,
        subject_name=subj.name if subj else "General",
        subject_color=subj.color if subj else "#6366F1",
        title=exam.title,
        exam_date=exam.exam_date,
        location=exam.location or "",
        total_marks=exam.total_marks,
        target_score=exam.target_score,
        notes=exam.notes or "",
        days_remaining=days_remaining,
        completion_percent=pct,
        needs_attention=needs_attention,
        topics=[SyllabusTopicOut.model_validate(tp) for tp in sorted(topics, key=lambda x: (x.unit_name, x.id))],
    )


@router.get("", response_model=List[ExamOut])
def list_exams(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exams = (
        db.query(Examination)
        .filter(Examination.user_id == current_user.id)
        .order_by(Examination.exam_date.asc())
        .all()
    )
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return [_serialize_exam(e, subjects_map) for e in exams]


@router.post("", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
def create_exam(
    payload: ExamCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = Examination(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        title=payload.title.strip(),
        exam_date=payload.exam_date,
        location=(payload.location or "").strip(),
        total_marks=payload.total_marks or 100,
        target_score=payload.target_score or 85,
        notes=(payload.notes or "").strip(),
    )
    db.add(exam)
    db.commit()
    db.refresh(exam)

    for tp in payload.topics or []:
        db.add(
            SyllabusTopic(
                exam_id=exam.id,
                unit_name=(tp.unit_name or "Unit 1").strip(),
                title=tp.title.strip(),
                difficulty=tp.difficulty or "Medium",
                importance=tp.importance or "High",
                estimated_minutes=tp.estimated_minutes or 45,
                completed=bool(tp.completed),
                revision_status=tp.revision_status or "Not Revised",
                notes=tp.notes or "",
            )
        )
    db.commit()
    db.refresh(exam)
    compute_recommendations(db, current_user)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_exam(exam, subjects_map)


@router.put("/{exam_id}", response_model=ExamOut)
def update_exam(
    exam_id: int,
    payload: ExamUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = db.query(Examination).filter(Examination.id == exam_id, Examination.user_id == current_user.id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(exam, k, v)
    db.commit()
    db.refresh(exam)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_exam(exam, subjects_map)


@router.delete("/{exam_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exam(
    exam_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = db.query(Examination).filter(Examination.id == exam_id, Examination.user_id == current_user.id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    db.delete(exam)
    db.commit()


@router.post("/{exam_id}/topics", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
def add_topic(
    exam_id: int,
    payload: SyllabusTopicCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = db.query(Examination).filter(Examination.id == exam_id, Examination.user_id == current_user.id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    db.add(
        SyllabusTopic(
            exam_id=exam.id,
            unit_name=(payload.unit_name or "Unit 1").strip(),
            title=payload.title.strip(),
            difficulty=payload.difficulty or "Medium",
            importance=payload.importance or "High",
            estimated_minutes=payload.estimated_minutes or 45,
            completed=bool(payload.completed),
            revision_status=payload.revision_status or "Not Revised",
            notes=payload.notes or "",
        )
    )
    db.commit()
    db.refresh(exam)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_exam(exam, subjects_map)


@router.put("/{exam_id}/topics/{topic_id}", response_model=ExamOut)
def update_topic(
    exam_id: int,
    topic_id: int,
    payload: SyllabusTopicUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = db.query(Examination).filter(Examination.id == exam_id, Examination.user_id == current_user.id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    topic = db.query(SyllabusTopic).filter(SyllabusTopic.id == topic_id, SyllabusTopic.exam_id == exam.id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Syllabus topic not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(topic, k, v)
    db.commit()
    db.refresh(exam)
    compute_recommendations(db, current_user)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_exam(exam, subjects_map)


@router.delete("/{exam_id}/topics/{topic_id}", response_model=ExamOut)
def delete_topic(
    exam_id: int,
    topic_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = db.query(Examination).filter(Examination.id == exam_id, Examination.user_id == current_user.id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    topic = db.query(SyllabusTopic).filter(SyllabusTopic.id == topic_id, SyllabusTopic.exam_id == exam.id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Syllabus topic not found.")
    db.delete(topic)
    db.commit()
    db.refresh(exam)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_exam(exam, subjects_map)


@router.get("/{exam_id}/strategy")
def get_exam_strategy(
    exam_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = db.query(Examination).filter(Examination.id == exam_id, Examination.user_id == current_user.id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")
    subj = db.query(Subject).filter(Subject.id == exam.subject_id).first() if exam.subject_id else None
    return generate_exam_strategy(exam, subj.name if subj else exam.title)
