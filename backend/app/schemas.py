from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field


# --- Auth & User ---
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    major: Optional[str] = "Computer Science"
    year_of_study: Optional[str] = "3rd Year"
    university: Optional[str] = ""


class UserLogin(BaseModel):
    email: str
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    major: Optional[str] = None
    year_of_study: Optional[str] = None
    university: Optional[str] = None
    daily_available_minutes: Optional[int] = Field(None, ge=30, le=960)
    current_energy_level: Optional[int] = Field(None, ge=1, le=5)
    preferred_study_time: Optional[str] = None
    focus_duration_minutes: Optional[int] = Field(None, ge=10, le=120)
    short_break_minutes: Optional[int] = Field(None, ge=1, le=30)
    long_break_minutes: Optional[int] = Field(None, ge=5, le=60)
    daily_focus_goal_sessions: Optional[int] = Field(None, ge=1, le=20)
    browser_notifications_enabled: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    major: str
    year_of_study: str
    university: str
    daily_available_minutes: int
    current_energy_level: int
    preferred_study_time: str
    focus_duration_minutes: int
    short_break_minutes: int
    long_break_minutes: int
    daily_focus_goal_sessions: int
    browser_notifications_enabled: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Subjects ---
class SubjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    code: Optional[str] = ""
    color: Optional[str] = "#6366F1"
    credits: Optional[int] = Field(3, ge=1, le=10)


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    code: Optional[str] = None
    color: Optional[str] = None
    credits: Optional[int] = Field(None, ge=1, le=10)


class SubjectOut(BaseModel):
    id: int
    name: str
    code: str
    color: str
    credits: int

    class Config:
        from_attributes = True


# --- Subtasks & Tasks ---
class SubtaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    estimated_minutes: Optional[int] = Field(20, ge=5, le=300)


class SubtaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    estimated_minutes: Optional[int] = Field(None, ge=5, le=300)
    is_completed: Optional[bool] = None


class SubtaskOut(BaseModel):
    id: int
    task_id: int
    title: str
    estimated_minutes: int
    is_completed: bool
    order_index: int

    class Config:
        from_attributes = True


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    subject_id: Optional[int] = None
    description: Optional[str] = ""
    category: Optional[str] = "Assignments"
    deadline: Optional[datetime] = None
    priority: Optional[str] = "Medium"
    estimated_minutes: Optional[int] = Field(60, ge=5, le=1440)
    difficulty: Optional[str] = "Medium"
    status: Optional[str] = "Not Started"
    progress_percent: Optional[int] = Field(0, ge=0, le=100)
    weightage: Optional[float] = Field(None, ge=0, le=100)
    submission_notes: Optional[str] = ""


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    subject_id: Optional[int] = None
    description: Optional[str] = None
    category: Optional[str] = None
    deadline: Optional[datetime] = None
    priority: Optional[str] = None
    estimated_minutes: Optional[int] = Field(None, ge=5, le=1440)
    difficulty: Optional[str] = None
    status: Optional[str] = None
    progress_percent: Optional[int] = Field(None, ge=0, le=100)
    weightage: Optional[float] = Field(None, ge=0, le=100)
    submission_notes: Optional[str] = None


class TaskOut(BaseModel):
    id: int
    subject_id: Optional[int]
    subject_name: Optional[str] = None
    subject_color: Optional[str] = None
    title: str
    description: str
    category: str
    deadline: Optional[datetime]
    priority: str
    estimated_minutes: int
    difficulty: str
    status: str
    progress_percent: int
    weightage: Optional[float]
    submission_notes: str
    completed_at: Optional[datetime]
    ai_priority_score: float
    is_overdue: bool = False
    subtasks: List[SubtaskOut] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# --- Examinations & Syllabus ---
class SyllabusTopicCreate(BaseModel):
    unit_name: Optional[str] = "Unit 1"
    title: str = Field(..., min_length=1, max_length=200)
    difficulty: Optional[str] = "Medium"
    importance: Optional[str] = "High"
    estimated_minutes: Optional[int] = Field(45, ge=5, le=480)
    completed: Optional[bool] = False
    revision_status: Optional[str] = "Not Revised"
    notes: Optional[str] = ""


class SyllabusTopicUpdate(BaseModel):
    unit_name: Optional[str] = None
    title: Optional[str] = None
    difficulty: Optional[str] = None
    importance: Optional[str] = None
    estimated_minutes: Optional[int] = Field(None, ge=5, le=480)
    completed: Optional[bool] = None
    revision_status: Optional[str] = None
    revision_count: Optional[int] = Field(None, ge=0, le=50)
    notes: Optional[str] = None


class SyllabusTopicOut(BaseModel):
    id: int
    exam_id: int
    unit_name: str
    title: str
    difficulty: str
    importance: str
    estimated_minutes: int
    completed: bool
    revision_status: str
    revision_count: int
    notes: str

    class Config:
        from_attributes = True


class ExamCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    subject_id: Optional[int] = None
    exam_date: datetime
    location: Optional[str] = ""
    total_marks: Optional[int] = Field(100, ge=1, le=1000)
    target_score: Optional[int] = Field(85, ge=1, le=1000)
    notes: Optional[str] = ""
    topics: Optional[List[SyllabusTopicCreate]] = []


class ExamUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    subject_id: Optional[int] = None
    exam_date: Optional[datetime] = None
    location: Optional[str] = None
    total_marks: Optional[int] = Field(None, ge=1, le=1000)
    target_score: Optional[int] = Field(None, ge=1, le=1000)
    notes: Optional[str] = None


class ExamOut(BaseModel):
    id: int
    subject_id: Optional[int]
    subject_name: Optional[str] = None
    subject_color: Optional[str] = None
    title: str
    exam_date: datetime
    location: str
    total_marks: int
    target_score: int
    notes: str
    days_remaining: int = 0
    completion_percent: float = 0.0
    needs_attention: bool = False
    topics: List[SyllabusTopicOut] = []

    class Config:
        from_attributes = True


# --- Study Sessions (Focus Mode) ---
class StudySessionCreate(BaseModel):
    task_id: Optional[int] = None
    subject_id: Optional[int] = None
    mode: Optional[str] = "pomodoro"
    planned_minutes: int = Field(25, ge=1, le=240)
    actual_minutes: int = Field(25, ge=1, le=240)
    completed: Optional[bool] = True
    notes: Optional[str] = ""
    new_task_progress: Optional[int] = Field(None, ge=0, le=100)


class StudySessionOut(BaseModel):
    id: int
    task_id: Optional[int]
    task_title: Optional[str] = None
    subject_id: Optional[int]
    subject_name: Optional[str] = None
    mode: str
    planned_minutes: int
    actual_minutes: int
    completed: bool
    started_at: datetime
    ended_at: datetime
    notes: str

    class Config:
        from_attributes = True


# --- Schedule & Availability ---
class FixedCommitment(BaseModel):
    title: str
    start_time: str  # "HH:MM"
    end_time: str  # "HH:MM"


class AvailabilityUpsert(BaseModel):
    date: date
    start_hour: str = "09:00"
    end_hour: str = "21:00"
    available_minutes: int = Field(240, ge=30, le=960)
    include_breaks: bool = True
    fixed_commitments: List[FixedCommitment] = []


class ScheduleBlockCreate(BaseModel):
    date: date
    title: str = Field(..., min_length=1, max_length=200)
    block_type: Optional[str] = "study"
    start_time: str
    end_time: str
    duration_minutes: Optional[int] = Field(None, ge=5, le=720)
    task_id: Optional[int] = None
    subject_id: Optional[int] = None
    priority: Optional[str] = "Medium"
    completed: Optional[bool] = False
    notes: Optional[str] = ""


class ScheduleBlockUpdate(BaseModel):
    date: Optional[date] = None
    title: Optional[str] = None
    block_type: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    duration_minutes: Optional[int] = Field(None, ge=5, le=720)
    completed: Optional[bool] = None
    priority: Optional[str] = None
    notes: Optional[str] = None


class ScheduleBlockOut(BaseModel):
    id: int
    task_id: Optional[int]
    subject_id: Optional[int]
    subject_name: Optional[str] = None
    subject_color: Optional[str] = None
    date: date
    title: str
    block_type: str
    start_time: str
    end_time: str
    duration_minutes: int
    priority: str
    completed: bool
    is_ai_generated: bool
    notes: str

    class Config:
        from_attributes = True


# --- Well-being ---
class WellbeingCheckInCreate(BaseModel):
    condition: str = "Feeling productive"
    mood_score: int = Field(3, ge=1, le=5)
    stress_level: int = Field(3, ge=1, le=5)
    energy_level: int = Field(3, ge=1, le=5)
    workload_level: int = Field(3, ge=1, le=5)
    sleep_hours: float = Field(7.0, ge=0, le=24)
    journal: Optional[str] = ""


class WellbeingCheckInOut(BaseModel):
    id: int
    date: date
    condition: str
    stress_level: int
    workload_level: int
    energy_level: int
    sleep_hours: float
    journal: str
    recommendation: str
    created_at: datetime

    class Config:
        from_attributes = True


# --- Chat ---
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    session_id: Optional[str] = "default"


class ChatMessageOut(BaseModel):
    id: int
    session_id: str
    role: str
    content: str
    provider: str
    created_at: datetime

    class Config:
        from_attributes = True


# --- Notifications ---
class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    category: str
    severity: str
    link: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True
