from datetime import date, datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    AIChatMessage,
    DailySchedule,
    Examination,
    MoodEntry,
    StressCheckIn,
    StudySession,
    Subject,
    Subtask,
    SyllabusTopic,
    Task,
    User,
)
from app.services.notifications import sync_notifications
from app.services.recommendation import compute_recommendations


def seed_demo_data(db: Session) -> None:
    """Create a realistic demo student account with rich academic data if not present."""
    existing = db.query(User).filter(User.email == "demo@academic.ai").first()
    if existing:
        return

    now = datetime.now(timezone.utc)
    today = now.date()

    user = User(
        full_name="Aarav Sharma",
        email="demo@academic.ai",
        password_hash=hash_password("demo123"),
        major="Computer Science & Engineering",
        year_of_study="3rd Year",
        university="National Institute of Technology",
        daily_available_minutes=210,
        current_energy_level=4,
        preferred_study_time="morning",
        focus_duration_minutes=25,
        short_break_minutes=5,
        long_break_minutes=15,
        daily_focus_goal_sessions=4,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Subjects
    s_dbms = Subject(user_id=user.id, name="Database Management Systems", code="DBMS", color="#6366F1", credits=4)
    s_daa = Subject(user_id=user.id, name="Design & Analysis of Algorithms", code="DAA", color="#8B5CF6", credits=4)
    s_os = Subject(user_id=user.id, name="Operating Systems", code="OS", color="#0EA5E9", credits=3)
    s_ml = Subject(user_id=user.id, name="Machine Learning", code="ML", color="#22C55E", credits=3)
    s_cn = Subject(user_id=user.id, name="Computer Networks", code="CN", color="#F59E0B", credits=3)
    db.add_all([s_dbms, s_daa, s_os, s_ml, s_cn])
    db.commit()

    # Tasks & Assignments
    t1 = Task(
        user_id=user.id, subject_id=s_dbms.id,
        title="DBMS Normalization & SQL Indexing Assignment",
        description="Complete BCNF decomposition proofs and benchmark B+ tree vs hash indexing queries.",
        category="Assignments",
        deadline=now + timedelta(hours=20),
        priority="Critical",
        estimated_minutes=90,
        difficulty="Medium",
        status="In Progress",
        progress_percent=45,
        weightage=15.0,
    )
    t2 = Task(
        user_id=user.id, subject_id=s_dbms.id,
        title="Revise Unit 3: Transactions & Concurrency Control",
        description="Cover ACID properties, serializability, 2PL, and deadlock prevention.",
        category="Exam preparation",
        deadline=now + timedelta(days=2),
        priority="High",
        estimated_minutes=60,
        difficulty="Difficult",
        status="Not Started",
        progress_percent=0,
    )
    t3 = Task(
        user_id=user.id, subject_id=s_daa.id,
        title="Dynamic Programming Practice Set (5 Problems)",
        description="Solve Knapsack, LCS, Matrix Chain Multiplication, Edit Distance, and Coin Change.",
        category="Coding practice",
        deadline=now - timedelta(hours=6),
        priority="High",
        estimated_minutes=75,
        difficulty="Difficult",
        status="In Progress",
        progress_percent=20,
    )
    t4 = Task(
        user_id=user.id, subject_id=s_ml.id,
        title="Regression Model Evaluation Report",
        description="Compare Ridge, Lasso, and ElasticNet with cross-validation curves and error analysis.",
        category="Projects",
        deadline=now + timedelta(days=4),
        priority="Medium",
        estimated_minutes=120,
        difficulty="Medium",
        status="Not Started",
        progress_percent=0,
        weightage=20.0,
    )
    t5 = Task(
        user_id=user.id, subject_id=s_os.id,
        title="CPU Scheduling Simulation Presentation",
        description="Prepare 10 slides comparing FCFS, SJF, Round Robin, and Multilevel Feedback Queue.",
        category="Presentations",
        deadline=now + timedelta(days=6),
        priority="Medium",
        estimated_minutes=50,
        difficulty="Easy",
        status="Not Started",
        progress_percent=0,
    )
    t6 = Task(
        user_id=user.id, subject_id=s_cn.id,
        title="TCP Congestion Control Literature Summary",
        description="Write a 1-page summary comparing Reno, Cubic, and BBR algorithms.",
        category="Research",
        deadline=now + timedelta(days=9),
        priority="Low",
        estimated_minutes=45,
        difficulty="Easy",
        status="Not Started",
        progress_percent=0,
    )
    t7 = Task(
        user_id=user.id, subject_id=s_os.id,
        title="Memory Paging Lab Assignment",
        description="Implement FIFO, LRU, and Optimal page replacement algorithms in Python.",
        category="Assignments",
        deadline=now - timedelta(days=2),
        priority="High",
        estimated_minutes=60,
        difficulty="Medium",
        status="Completed",
        progress_percent=100,
        weightage=10.0,
        completed_at=now - timedelta(days=2, hours=4),
    )
    t8 = Task(
        user_id=user.id, subject_id=s_ml.id,
        title="Linear Algebra Refresher Homework",
        description="Eigenvalues, eigenvectors, and SVD matrix exercises.",
        category="Homework",
        deadline=now - timedelta(days=1),
        priority="Medium",
        estimated_minutes=45,
        difficulty="Medium",
        status="Completed",
        progress_percent=100,
        completed_at=now - timedelta(days=1, hours=3),
    )
    t9 = Task(
        user_id=user.id, subject_id=s_dbms.id,
        title="ER Diagram Case Study",
        description="Design normalized ER schema for a hospital appointment system.",
        category="Assignments",
        deadline=now + timedelta(days=1),
        priority="Medium",
        estimated_minutes=40,
        difficulty="Easy",
        status="Completed",
        progress_percent=100,
        weightage=10.0,
        completed_at=now - timedelta(hours=3),
    )
    db.add_all([t1, t2, t3, t4, t5, t6, t7, t8, t9])
    db.commit()

    # Subtasks for t1
    db.add_all([
        Subtask(task_id=t1.id, title="Verify functional dependencies & minimal cover", estimated_minutes=20, is_completed=True, order_index=0),
        Subtask(task_id=t1.id, title="Complete BCNF decomposition proofs", estimated_minutes=25, is_completed=True, order_index=1),
        Subtask(task_id=t1.id, title="Run B+ tree indexing benchmark queries", estimated_minutes=30, is_completed=False, order_index=2),
        Subtask(task_id=t1.id, title="Export screenshots & write conclusion", estimated_minutes=15, is_completed=False, order_index=3),
    ])

    # Examinations & Syllabus Topics
    ex_dbms = Examination(
        user_id=user.id, subject_id=s_dbms.id,
        title="DBMS Midterm Examination",
        exam_date=now + timedelta(days=3),
        location="Block A · Room 302",
        total_marks=100, target_score=90,
        notes="Focus heavily on normalization, SQL joins, and concurrency protocols.",
    )
    ex_daa = Examination(
        user_id=user.id, subject_id=s_daa.id,
        title="DAA Mid-Semester Exam",
        exam_date=now + timedelta(days=5),
        location="Main Hall · Seat 14",
        total_marks=100, target_score=85,
        notes="Practice recurrence proofs and dynamic programming state transitions.",
    )
    ex_ml = Examination(
        user_id=user.id, subject_id=s_ml.id,
        title="Machine Learning Quiz 2",
        exam_date=now + timedelta(days=11),
        location="CS Lab 2",
        total_marks=50, target_score=44,
        notes="Covers regularization, bias-variance tradeoff, and logistic regression.",
    )
    db.add_all([ex_dbms, ex_daa, ex_ml])
    db.commit()

    db.add_all([
        SyllabusTopic(exam_id=ex_dbms.id, unit_name="Unit 1", title="ER Modeling & Relational Schema", difficulty="Easy", importance="High", estimated_minutes=30, completed=True, revision_status="Mastered", revision_count=2),
        SyllabusTopic(exam_id=ex_dbms.id, unit_name="Unit 1", title="Relational Algebra & SQL Queries", difficulty="Medium", importance="High", estimated_minutes=45, completed=True, revision_status="First Revision", revision_count=1),
        SyllabusTopic(exam_id=ex_dbms.id, unit_name="Unit 2", title="Functional Dependencies & Normalization", difficulty="Medium", importance="High", estimated_minutes=50, completed=True, revision_status="First Revision", revision_count=1),
        SyllabusTopic(exam_id=ex_dbms.id, unit_name="Unit 3", title="Transactions & ACID Properties", difficulty="Medium", importance="High", estimated_minutes=40, completed=False, revision_status="Not Revised", revision_count=0),
        SyllabusTopic(exam_id=ex_dbms.id, unit_name="Unit 3", title="Concurrency Control & 2PL", difficulty="Difficult", importance="High", estimated_minutes=60, completed=False, revision_status="Not Revised", revision_count=0),

        SyllabusTopic(exam_id=ex_daa.id, unit_name="Unit 1", title="Asymptotic Analysis & Master Theorem", difficulty="Medium", importance="High", estimated_minutes=40, completed=True, revision_status="First Revision", revision_count=1),
        SyllabusTopic(exam_id=ex_daa.id, unit_name="Unit 2", title="Divide and Conquer Algorithms", difficulty="Easy", importance="Medium", estimated_minutes=30, completed=True, revision_status="Mastered", revision_count=2),
        SyllabusTopic(exam_id=ex_daa.id, unit_name="Unit 3", title="Greedy Algorithms & Huffman Coding", difficulty="Medium", importance="High", estimated_minutes=45, completed=False, revision_status="Not Revised", revision_count=0),
        SyllabusTopic(exam_id=ex_daa.id, unit_name="Unit 4", title="Dynamic Programming Fundamentals", difficulty="Difficult", importance="High", estimated_minutes=70, completed=False, revision_status="Not Revised", revision_count=0),
        SyllabusTopic(exam_id=ex_daa.id, unit_name="Unit 4", title="Graph Shortest Paths (Dijkstra / Bellman-Ford)", difficulty="Difficult", importance="High", estimated_minutes=60, completed=False, revision_status="Not Revised", revision_count=0),

        SyllabusTopic(exam_id=ex_ml.id, unit_name="Unit 1", title="Linear & Logistic Regression", difficulty="Easy", importance="High", estimated_minutes=35, completed=True, revision_status="First Revision", revision_count=1),
        SyllabusTopic(exam_id=ex_ml.id, unit_name="Unit 2", title="Bias-Variance Tradeoff & Regularization", difficulty="Medium", importance="High", estimated_minutes=45, completed=True, revision_status="First Revision", revision_count=1),
        SyllabusTopic(exam_id=ex_ml.id, unit_name="Unit 2", title="Decision Trees & Ensemble Methods", difficulty="Medium", importance="Medium", estimated_minutes=50, completed=False, revision_status="Not Revised", revision_count=0),
    ])

    # Historical Study Sessions across last 7 days
    session_specs = [
        (6, s_dbms.id, t9.id, 45),
        (5, s_daa.id, t3.id, 60),
        (4, s_os.id, t7.id, 50),
        (3, s_ml.id, t8.id, 40),
        (2, s_os.id, t7.id, 75),
        (2, s_dbms.id, t1.id, 25),
        (1, s_ml.id, t8.id, 55),
        (0, s_dbms.id, t1.id, 35),
    ]
    for days_ago, sid, tid, mins in session_specs:
        st = now - timedelta(days=days_ago, hours=2)
        db.add(StudySession(
            user_id=user.id,
            subject_id=sid,
            task_id=tid,
            mode="pomodoro",
            planned_minutes=mins,
            actual_minutes=mins,
            completed=True,
            started_at=st,
            ended_at=st + timedelta(minutes=mins),
            notes="Focused session logged",
        ))

    # Daily Schedule for today
    db.add_all([
        DailySchedule(user_id=user.id, subject_id=s_dbms.id, task_id=t1.id, date=today, title="DBMS Normalization & SQL Indexing Assignment", block_type="study", start_time="09:30", end_time="10:15", duration_minutes=45, priority="Critical", is_ai_generated=True, notes="Due tomorrow—finish B+ tree benchmarks"),
        DailySchedule(user_id=user.id, date=today, title="Short Recharge Break", block_type="break", start_time="10:15", end_time="10:25", duration_minutes=10, priority="Low", is_ai_generated=True, notes="Stretch & hydrate"),
        DailySchedule(user_id=user.id, subject_id=s_dbms.id, task_id=t2.id, date=today, title="Revise Unit 3: Transactions & Concurrency Control", block_type="exam_prep", start_time="10:25", end_time="11:10", duration_minutes=45, priority="High", is_ai_generated=True, notes="DBMS Midterm in 3 days"),
        DailySchedule(user_id=user.id, date=today, title="Algorithms Lecture", block_type="commitment", start_time="14:00", end_time="15:30", duration_minutes=90, priority="High", is_ai_generated=False, notes="Room 204"),
        DailySchedule(user_id=user.id, subject_id=s_daa.id, task_id=t3.id, date=today, title="Dynamic Programming Practice Set", block_type="study", start_time="16:30", end_time="17:20", duration_minutes=50, priority="High", is_ai_generated=True, notes="Clear overdue practice problems"),
    ])

    # Well-being entries (last 4 days)
    for d_ago, cond, stress, energy, sleep, workload in [
        (3, "Feeling productive", 2, 4, 7.5, 3),
        (2, "Feeling tired", 3, 2, 5.5, 4),
        (1, "Feeling stressed", 4, 3, 6.5, 4),
        (0, "Feeling productive", 3, 4, 7.2, 3),
    ]:
        dt = today - timedelta(days=d_ago)
        db.add(MoodEntry(user_id=user.id, date=dt, condition=cond, mood_score=energy, energy_level=energy, sleep_hours=sleep, journal=""))
        db.add(StressCheckIn(
            user_id=user.id, date=dt, condition=cond, stress_level=stress,
            workload_level=workload, energy_level=energy, sleep_hours=sleep,
            journal="Steady focus on upcoming midterms." if d_ago == 0 else "",
            recommendation="Keep energy steady by taking 5-minute breaks every 25–45 minutes.",
        ))

    # Welcome AI Chat messages
    db.add_all([
        AIChatMessage(user_id=user.id, session_id="default", role="user", content="I have assignments and exams coming up this week. Where should I start?", provider="demo"),
        AIChatMessage(
            user_id=user.id, session_id="default", role="assistant", provider="demo",
            content=(
                "Welcome back, Aarav! Looking at your live deadlines:\n\n"
                "1. **Must Do Now:** Finish **DBMS Normalization & SQL Indexing Assignment** (due within 24h, already 45% done).\n"
                "2. **Next:** Revise **DBMS Unit 3 (Transactions & Concurrency Control)** — your midterm is in **3 days**.\n"
                "3. **Clear Overdue:** Dedicate a focused 35–45 min block to **Dynamic Programming Practice Set**.\n\n"
                "Want a 60-minute study plan or a quick breakdown of any topic? Just ask!"
            ),
        ),
    ])

    db.commit()
    compute_recommendations(db, user)
    sync_notifications(db, user)
