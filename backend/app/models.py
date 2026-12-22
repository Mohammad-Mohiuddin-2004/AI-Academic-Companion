from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    major = Column(String(120), default="Computer Science")
    year_of_study = Column(String(50), default="3rd Year")
    university = Column(String(160), default="")

    # Academic & scheduling preferences
    daily_available_minutes = Column(Integer, default=240)
    current_energy_level = Column(Integer, default=3)  # 1 (very low) - 5 (high)
    preferred_study_time = Column(String(30), default="morning")  # morning | afternoon | evening | night
    focus_duration_minutes = Column(Integer, default=25)
    short_break_minutes = Column(Integer, default=5)
    long_break_minutes = Column(Integer, default=15)
    daily_focus_goal_sessions = Column(Integer, default=4)
    browser_notifications_enabled = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    subjects = relationship("Subject", back_populates="user", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="user", cascade="all, delete-orphan")
    exams = relationship("Examination", back_populates="user", cascade="all, delete-orphan")
    study_sessions = relationship("StudySession", back_populates="user", cascade="all, delete-orphan")
    schedule_blocks = relationship("DailySchedule", back_populates="user", cascade="all, delete-orphan")
    mood_entries = relationship("MoodEntry", back_populates="user", cascade="all, delete-orphan")
    stress_checkins = relationship("StressCheckIn", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    chat_messages = relationship("AIChatMessage", back_populates="user", cascade="all, delete-orphan")
    availability_settings = relationship("AvailabilityConfig", back_populates="user", cascade="all, delete-orphan")


class Subject(Base):
    __tablename__ = "subjects"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_user_subject_name"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    code = Column(String(30), default="")
    color = Column(String(20), default="#6366F1")
    credits = Column(Integer, default=3)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="subjects")
    tasks = relationship("Task", back_populates="subject")
    exams = relationship("Examination", back_populates="subject")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(200), nullable=False)
    description = Column(Text, default="")
    category = Column(String(50), default="Assignments")
    # Categories: Assignments, Homework, Projects, Exam preparation, Coding practice,
    #             Research, Presentations, Personal academic goals
    deadline = Column(DateTime(timezone=True), nullable=True, index=True)
    priority = Column(String(20), default="Medium")  # Low | Medium | High | Critical
    estimated_minutes = Column(Integer, default=60)
    difficulty = Column(String(20), default="Medium")  # Easy | Medium | Difficult
    status = Column(String(20), default="Not Started")  # Not Started | In Progress | Completed
    progress_percent = Column(Integer, default=0)

    # Assignment-specific metadata
    weightage = Column(Float, nullable=True)
    submission_notes = Column(Text, default="")
    completed_at = Column(DateTime(timezone=True), nullable=True)

    # Cached recommendation attributes
    ai_priority_score = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="tasks")
    subject = relationship("Subject", back_populates="tasks")
    subtasks = relationship("Subtask", back_populates="task", cascade="all, delete-orphan")
    study_sessions = relationship("StudySession", back_populates="task")


class Subtask(Base):
    __tablename__ = "subtasks"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    estimated_minutes = Column(Integer, default=20)
    is_completed = Column(Boolean, default=False)
    order_index = Column(Integer, default=0)

    task = relationship("Task", back_populates="subtasks")


class Examination(Base):
    __tablename__ = "examinations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(200), nullable=False)
    exam_date = Column(DateTime(timezone=True), nullable=False, index=True)
    location = Column(String(120), default="")
    total_marks = Column(Integer, default=100)
    target_score = Column(Integer, default=85)
    notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="exams")
    subject = relationship("Subject", back_populates="exams")
    topics = relationship("SyllabusTopic", back_populates="exam", cascade="all, delete-orphan")


class SyllabusTopic(Base):
    __tablename__ = "syllabus_topics"

    id = Column(Integer, primary_key=True, index=True)
    exam_id = Column(Integer, ForeignKey("examinations.id", ondelete="CASCADE"), nullable=False, index=True)
    unit_name = Column(String(80), default="Unit 1")
    title = Column(String(200), nullable=False)
    difficulty = Column(String(20), default="Medium")  # Easy | Medium | Difficult
    importance = Column(String(20), default="High")  # Low | Medium | High
    estimated_minutes = Column(Integer, default=45)
    completed = Column(Boolean, default=False)
    revision_status = Column(String(30), default="Not Revised")  # Not Revised | First Revision | Mastered
    revision_count = Column(Integer, default=0)
    notes = Column(Text, default="")

    exam = relationship("Examination", back_populates="topics")


class StudySession(Base):
    __tablename__ = "study_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)

    mode = Column(String(30), default="pomodoro")  # pomodoro | short_break | long_break | custom
    planned_minutes = Column(Integer, default=25)
    actual_minutes = Column(Integer, default=25)
    completed = Column(Boolean, default=True)
    started_at = Column(DateTime(timezone=True), default=utcnow)
    ended_at = Column(DateTime(timezone=True), default=utcnow)
    notes = Column(Text, default="")

    user = relationship("User", back_populates="study_sessions")
    task = relationship("Task", back_populates="study_sessions")


class AvailabilityConfig(Base):
    __tablename__ = "availability_configs"
    __table_args__ = (UniqueConstraint("user_id", "date", name="uq_user_avail_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    start_hour = Column(String(10), default="09:00")
    end_hour = Column(String(10), default="21:00")
    available_minutes = Column(Integer, default=240)
    include_breaks = Column(Boolean, default=True)
    fixed_commitments_json = Column(Text, default="[]")  # JSON list of {title, start_time, end_time}

    user = relationship("User", back_populates="availability_settings")


class DailySchedule(Base):
    __tablename__ = "daily_schedules"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)

    date = Column(Date, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    block_type = Column(String(30), default="study")  # study | break | commitment | exam_prep | review
    start_time = Column(String(10), nullable=False)  # "HH:MM"
    end_time = Column(String(10), nullable=False)  # "HH:MM"
    duration_minutes = Column(Integer, default=45)
    priority = Column(String(20), default="Medium")
    completed = Column(Boolean, default=False)
    is_ai_generated = Column(Boolean, default=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="schedule_blocks")


class MoodEntry(Base):
    __tablename__ = "mood_entries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    condition = Column(String(40), nullable=False)
    # Feeling productive | Feeling tired | Feeling stressed | Feeling overwhelmed | Feeling unmotivated
    mood_score = Column(Integer, default=3)  # 1-5
    energy_level = Column(Integer, default=3)  # 1-5
    sleep_hours = Column(Float, default=7.0)
    journal = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="mood_entries")


class StressCheckIn(Base):
    __tablename__ = "stress_checkins"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    stress_level = Column(Integer, default=3)  # 1 (low) - 5 (severe)
    workload_level = Column(Integer, default=3)  # 1 - 5
    sleep_hours = Column(Float, default=7.0)
    energy_level = Column(Integer, default=3)  # 1 - 5
    condition = Column(String(40), default="Feeling productive")
    journal = Column(Text, default="")
    recommendation = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="stress_checkins")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(40), default="reminder")  # deadline | exam | overdue | session | goal | revision
    severity = Column(String(20), default="info")  # info | warning | urgent | success
    link = Column(String(120), default="/dashboard")
    dedup_key = Column(String(160), nullable=True, index=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="notifications")


class AIChatMessage(Base):
    __tablename__ = "ai_chat_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    session_id = Column(String(64), default="default", index=True)
    role = Column(String(20), nullable=False)  # user | assistant
    content = Column(Text, nullable=False)
    provider = Column(String(30), default="demo")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="chat_messages")
