from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Subject, Subtask, Task, User
from app.schemas import SubtaskCreate, SubtaskOut, SubtaskUpdate, TaskCreate, TaskOut, TaskUpdate
from app.services.ai_service import generate_subtask_suggestions
from app.services.recommendation import compute_recommendations

router = APIRouter(prefix="/api/tasks", tags=["Tasks & Assignments"])


def _utc(dt):
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _serialize_task(task: Task, subjects_map: dict) -> TaskOut:
    now = datetime.now(timezone.utc)
    subj = subjects_map.get(task.subject_id) if task.subject_id else None
    is_overdue = (
        task.status != "Completed" and task.deadline is not None and _utc(task.deadline) < now
    )
    return TaskOut(
        id=task.id,
        subject_id=task.subject_id,
        subject_name=subj.name if subj else "General",
        subject_color=subj.color if subj else "#6366F1",
        title=task.title,
        description=task.description or "",
        category=task.category,
        deadline=task.deadline,
        priority=task.priority,
        estimated_minutes=task.estimated_minutes,
        difficulty=task.difficulty,
        status=task.status,
        progress_percent=task.progress_percent or 0,
        weightage=task.weightage,
        submission_notes=task.submission_notes or "",
        completed_at=task.completed_at,
        ai_priority_score=round(task.ai_priority_score or 0.0, 1),
        is_overdue=is_overdue,
        subtasks=[SubtaskOut.model_validate(st) for st in sorted(task.subtasks, key=lambda x: (x.order_index, x.id))],
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


@router.get("", response_model=List[TaskOut])
def list_tasks(
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    sort_by: Optional[str] = Query("deadline"),  # deadline | priority | score | created
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Task).filter(Task.user_id == current_user.id)
    if category:
        q = q.filter(Task.category == category)
    if priority:
        q = q.filter(Task.priority == priority)
    if status_filter:
        q = q.filter(Task.status == status_filter)

    tasks = q.all()
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}

    if sort_by == "score":
        tasks.sort(key=lambda t: t.ai_priority_score or 0, reverse=True)
    elif sort_by == "priority":
        rank = {"Critical": 4, "High": 3, "Medium": 2, "Low": 1}
        tasks.sort(key=lambda t: rank.get(t.priority, 2), reverse=True)
    elif sort_by == "created":
        tasks.sort(key=lambda t: t.created_at, reverse=True)
    else:
        far_future = datetime(2099, 12, 31, tzinfo=timezone.utc)
        tasks.sort(key=lambda t: (t.status == "Completed", _utc(t.deadline) or far_future))

    return [_serialize_task(t, subjects_map) for t in tasks]


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.subject_id:
        subj = db.query(Subject).filter(Subject.id == payload.subject_id, Subject.user_id == current_user.id).first()
        if not subj:
            raise HTTPException(status_code=400, detail="Invalid subject selected.")

    completed_at = datetime.now(timezone.utc) if payload.status == "Completed" else None
    progress = 100 if payload.status == "Completed" else (payload.progress_percent or 0)

    task = Task(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        title=payload.title.strip(),
        description=(payload.description or "").strip(),
        category=payload.category or "Assignments",
        deadline=payload.deadline,
        priority=payload.priority or "Medium",
        estimated_minutes=payload.estimated_minutes or 60,
        difficulty=payload.difficulty or "Medium",
        status=payload.status or "Not Started",
        progress_percent=progress,
        weightage=payload.weightage,
        submission_notes=payload.submission_notes or "",
        completed_at=completed_at,
    )
    db.add(task)
    db.commit()
    db.refresh(task)

    compute_recommendations(db, current_user)
    db.refresh(task)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_task(task, subjects_map)


@router.put("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(task, k, v)

    if data.get("status") == "Completed":
        task.progress_percent = 100
        if not task.completed_at:
            task.completed_at = datetime.now(timezone.utc)
    elif data.get("progress_percent") == 100:
        task.status = "Completed"
        if not task.completed_at:
            task.completed_at = datetime.now(timezone.utc)
    elif "status" in data and data["status"] != "Completed":
        task.completed_at = None

    db.commit()
    compute_recommendations(db, current_user)
    db.refresh(task)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_task(task, subjects_map)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()


@router.post("/{task_id}/breakdown", response_model=TaskOut)
def breakdown_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if not task.subtasks:
        suggestions = generate_subtask_suggestions(task)
        for idx, s in enumerate(suggestions):
            db.add(
                Subtask(
                    task_id=task.id,
                    title=s["title"],
                    estimated_minutes=s["estimated_minutes"],
                    is_completed=False,
                    order_index=idx,
                )
            )
        db.commit()
        db.refresh(task)
    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_task(task, subjects_map)


@router.post("/{task_id}/subtasks", response_model=SubtaskOut, status_code=status.HTTP_201_CREATED)
def add_subtask(
    task_id: int,
    payload: SubtaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    st = Subtask(
        task_id=task.id,
        title=payload.title.strip(),
        estimated_minutes=payload.estimated_minutes or 20,
        order_index=len(task.subtasks),
    )
    db.add(st)
    db.commit()
    db.refresh(st)
    return st


@router.put("/{task_id}/subtasks/{subtask_id}", response_model=TaskOut)
def update_subtask(
    task_id: int,
    subtask_id: int,
    payload: SubtaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    st = db.query(Subtask).filter(Subtask.id == subtask_id, Subtask.task_id == task.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Subtask not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(st, k, v)
    db.commit()
    db.refresh(task)

    # Auto-sync task progress from subtasks
    if task.subtasks:
        done = sum(1 for x in task.subtasks if x.is_completed)
        task.progress_percent = round(done / len(task.subtasks) * 100)
        if task.progress_percent == 100:
            task.status = "Completed"
            task.completed_at = datetime.now(timezone.utc)
        elif done > 0 and task.status == "Not Started":
            task.status = "In Progress"
        db.commit()
        db.refresh(task)

    subjects_map = {s.id: s for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}
    return _serialize_task(task, subjects_map)


@router.delete("/{task_id}/subtasks/{subtask_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subtask(
    task_id: int,
    subtask_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    st = db.query(Subtask).filter(Subtask.id == subtask_id, Subtask.task_id == task.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Subtask not found.")
    db.delete(st)
    db.commit()
