from datetime import datetime, timezone
from typing import Dict, List
import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AIChatMessage, Examination, StressCheckIn, Subject, Task, User
from app.services.recommendation import compute_recommendations


def _utc(dt):
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def build_student_context(db: Session, user: User) -> Dict:
    """Gather real-time academic context for prompt injection and smart fallback."""
    now = datetime.now(timezone.utc)
    subjects = {s.id: s for s in db.query(Subject).filter(Subject.user_id == user.id).all()}
    tasks = db.query(Task).filter(Task.user_id == user.id).all()
    pending = [t for t in tasks if t.status != "Completed"]
    overdue = [t for t in pending if t.deadline and _utc(t.deadline) < now]

    exams = (
        db.query(Examination)
        .filter(Examination.user_id == user.id)
        .order_by(Examination.exam_date.asc())
        .all()
    )
    exam_summaries = []
    for ex in exams:
        days = max(0, (_utc(ex.exam_date) - now).days)
        topics = ex.topics or []
        done = sum(1 for tp in topics if tp.completed)
        pct = round(done / len(topics) * 100) if topics else 0
        unfinished = [tp.title for tp in topics if not tp.completed][:4]
        subj = subjects.get(ex.subject_id) if ex.subject_id else None
        exam_summaries.append(
            {
                "title": ex.title,
                "subject": subj.name if subj else ex.title,
                "days_left": days,
                "completion_percent": pct,
                "done_topics": done,
                "total_topics": len(topics),
                "unfinished_sample": unfinished,
            }
        )

    latest_wb = (
        db.query(StressCheckIn)
        .filter(StressCheckIn.user_id == user.id)
        .order_by(StressCheckIn.created_at.desc())
        .first()
    )

    recs = compute_recommendations(db, user)

    top_tasks = recs["all_ranked"][:5]

    lines = [
        f"Student: {user.full_name} ({user.major}, {user.year_of_study})",
        f"Available study time today: {user.daily_available_minutes} minutes | Energy level: {user.current_energy_level}/5 | Preferred time: {user.preferred_study_time}",
        f"Workload: {recs['workload_level']} | Pending tasks: {len(pending)} | Overdue: {len(overdue)}",
    ]
    if latest_wb:
        lines.append(
            f"Latest well-being check-in: {latest_wb.condition}, stress {latest_wb.stress_level}/5, "
            f"energy {latest_wb.energy_level}/5, sleep {latest_wb.sleep_hours}h"
        )
    if top_tasks:
        lines.append("Top prioritized pending tasks:")
        for i, t in enumerate(top_tasks, 1):
            dl = t["deadline"][:10] if t["deadline"] else "no deadline"
            lines.append(
                f"  {i}. {t['title']} [{t['subject_name']}] - {t['category']}, Priority: {t['priority']}, "
                f"Due: {dl}, Progress: {t['progress_percent']}%, Est: {t['remaining_minutes']}m left, Score: {t['score']}"
            )
    if exam_summaries:
        lines.append("Upcoming examinations:")
        for e in exam_summaries:
            lines.append(
                f"  - {e['title']} in {e['days_left']} day(s) | Syllabus: {e['completion_percent']}% "
                f"({e['done_topics']}/{e['total_topics']} topics) | Unfinished: {', '.join(e['unfinished_sample']) or 'None'}"
            )

    return {
        "prompt_text": "\n".join(lines),
        "recs": recs,
        "pending_count": len(pending),
        "overdue_count": len(overdue),
        "exam_summaries": exam_summaries,
        "latest_wb": latest_wb,
        "top_tasks": top_tasks,
    }


SYSTEM_PROMPT = """You are **Academic AI Assistant**, the intelligent personal academic companion inside the AI Academic Companion platform.
Your role:
- Help students prioritize tasks, plan realistic schedules, prepare for exams, break down assignments, explain concepts simply, debug code, overcome procrastination, and manage academic stress.
- Always ground your advice in the student's actual live academic context provided below (tasks, deadlines, exams, syllabus completion, energy level, available time).
- Be concise, warm, structured (bullet points / clear steps), and practical. Never overwhelm the student.
- Never claim to be a medical or mental-health diagnostic tool; if severe or persistent distress is expressed, gently encourage reaching out to a trusted counselor, advisor, or healthcare professional.
"""


async def _call_openai(messages: List[Dict]) -> str:
    url = f"{settings.OPENAI_BASE_URL}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": settings.OPENAI_MODEL,
        "messages": messages,
        "temperature": 0.6,
        "max_tokens": 700,
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()


async def _call_gemini(system_text: str, user_message: str, history: List[Dict]) -> str:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )
    contents = []
    for h in history[-8:]:
        role = "user" if h["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": h["content"]}]})
    contents.append({"role": "user", "parts": [{"text": user_message}]})

    payload = {
        "system_instruction": {"parts": [{"text": system_text}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.6, "maxOutputTokens": 700},
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"].strip()


def _demo_contextual_reply(user: User, message: str, ctx: Dict) -> str:
    """Intelligent, context-aware fallback response when no external LLM API key is configured."""
    m = message.lower()
    top = ctx["top_tasks"]
    exams = ctx["exam_summaries"]
    wb = ctx["latest_wb"]
    recs = ctx["recs"]

    # Stress / overwhelmed / unmotivated
    if any(k in m for k in ["stress", "overwhelm", "anxious", "burnout", "tired", "motivated", "motivat", "procrastinat"]):
        first_task = top[0] if top else None
        starter = (
            f"Start with just **15 minutes** on **{first_task['title']}** ({first_task['subject_name']})—stop when the timer rings if you want."
            if first_task
            else "Pick one tiny 10-minute task—just opening your notes counts."
        )
        return (
            f"I hear you, {user.full_name.split()[0]}. You don't have to solve everything tonight.\n\n"
            f"**Here's a low-pressure reset:**\n"
            f"- **Step 1 (2 min):** Step away from the screen, drink water, and take 4 slow breaths.\n"
            f"- **Step 2 (15 min):** {starter}\n"
            f"- **Step 3:** After 15 minutes, decide whether to continue or take a short break.\n\n"
            f"Right now your workload is **{recs['workload_level']}** with **{ctx['pending_count']}** pending task(s). "
            f"Focus on progress over perfection. *(Note: I'm an academic assistant, not a medical service—if stress feels persistent or severe, please reach out to a campus counselor or trusted professional.)*"
        )

    # One hour / what should I study / right now / next
    if any(k in m for k in ["one hour", "1 hour", "what should i", "right now", "study next", "next task", "priorit"]):
        if not top:
            return "You have no pending tasks right now! Consider reviewing notes for an upcoming exam or setting a new academic goal."
        t1 = top[0]
        t2 = top[1] if len(top) > 1 else None
        if "one hour" in m or "1 hour" in m or "60 min" in m:
            if t2:
                return (
                    f"With **60 minutes**, here is your highest-impact split based on your live deadlines:\n\n"
                    f"1. **First 35 minutes — {t1['title']}** ({t1['subject_name']})\n"
                    f"   - *{t1['why_important']}*\n"
                    f"2. **5-minute break** — stretch and reset.\n"
                    f"3. **Final 20 minutes — {t2['title']}** ({t2['subject_name']})\n"
                    f"   - *{t2['why_important']}*\n\n"
                    f"Want me to start this in **Focus Mode**? Click the Focus Mode tab and select **{t1['title']}**."
                )
            return (
                f"With **60 minutes**, dedicate a focused block to **{t1['title']}** ({t1['subject_name']}):\n"
                f"- **45 min** deep work\n- **5 min** break\n- **10 min** quick recap & next-step notes.\n\n"
                f"Why: {t1['why_important']}"
            )
        plan_lines = [
            f"Based on your deadlines, exam dates, and energy level (**{user.current_energy_level}/5**), here is your priority order:\n"
        ]
        for idx, t in enumerate(top[:3], 1):
            plan_lines.append(
                f"{idx}. **{t['title']}** ({t['subject_name']}) — Score **{t['score']}** · *{t['tier']}* · "
                f"Recommended: **{t['recommended_minutes']} min**\n   - {t['why_important']}"
            )
        return "\n".join(plan_lines)

    # Exam / syllabus / revision plan
    if any(k in m for k in ["exam", "revision", "syllabus", "test", "midterm", "final", "prepare"]):
        if not exams:
            return "You don't have any exams added yet. Add your exam dates and syllabus topics in **Exam Planner**, and I'll generate a targeted revision plan!"
        weakest = min(exams, key=lambda e: (e["days_left"], e["completion_percent"]))
        topics_list = ", ".join(weakest["unfinished_sample"]) or "Review completed topics & past papers"
        return (
            f"Let's build a focused revision strategy from your **Exam Planner**:\n\n"
            + "\n".join(
                f"- **{e['title']}** — in **{e['days_left']} day(s)** · **{e['completion_percent']}%** complete ({e['done_topics']}/{e['total_topics']} topics)"
                for e in exams[:4]
            )
            + f"\n\n**Top priority:** Focus first on **{weakest['title']}**.\n"
            f"- **Target topics:** {topics_list}\n"
            f"- **Strategy:** Use 45-minute active recall blocks (summarize from memory, then practice 3–5 likely exam questions), followed by 10-minute breaks.\n"
            f"- Head to **Exam Planner** and click **Generate Strategy** on any exam for a day-by-day checklist."
        )

    # Break down task / assignment
    if any(k in m for k in ["break down", "smaller", "subtask", "assignment", "project"]):
        target = top[0]["title"] if top else "your assignment"
        return (
            f"Here is a clean 4-step breakdown for **{target}**:\n\n"
            f"1. **Clarify requirements (15 min):** Re-read the rubric and list the exact deliverables.\n"
            f"2. **Outline & gather material (20 min):** Collect lecture notes, formulas, or dataset links.\n"
            f"3. **Core implementation / draft (45 min):** Complete the main section without worrying about perfection.\n"
            f"4. **Review & polish (20 min):** Test/proofread, check formatting, and verify submission requirements.\n\n"
            f"Tip: You can click **Break into Subtasks** on any task in **My Tasks** to save these steps directly."
        )

    # Organize workload / multiple assignments
    if any(k in m for k in ["workload", "organize", "plan", "schedule", "week", "assignments"]):
        return (
            f"Let's organize your workload calmly:\n\n"
            f"- **Pending tasks:** {ctx['pending_count']} ({ctx['overdue_count']} overdue)\n"
            f"- **Current workload:** {recs['workload_level']}\n"
            f"- **Available time today:** {user.daily_available_minutes} minutes\n\n"
            f"**Recommended action plan:**\n"
            + (
                "\n".join(
                    f"- **{t['tier']}:** {t['title']} ({t['recommended_minutes']} min) — {t['subject_name']}"
                    for t in top[:3]
                )
                if top
                else "- Add your upcoming deadlines to start getting automated schedules."
            )
            + "\n\nOpen **Smart Schedule** and click **Generate AI Schedule** to time-block this automatically with breaks."
        )

    # General academic response
    summary = (
        f"I'm looking at your live academic snapshot (**{ctx['pending_count']}** pending tasks, "
        f"**{len(exams)}** exam(s), energy **{user.current_energy_level}/5**).\n\n"
    )
    if top:
        summary += (
            f"Right now, your highest-priority item is **{top[0]['title']}** ({top[0]['subject_name']}, "
            f"recommended **{top[0]['recommended_minutes']} min**).\n\n"
        )
    summary += (
        "I can help you with:\n"
        "- **\"I have only one hour. What should I study?\"**\n"
        "- **\"Build a revision plan for my upcoming exams.\"**\n"
        "- **\"Break down my hardest assignment into small steps.\"**\n"
        "- **\"I feel overwhelmed and can't get motivated.\"**\n\n"
        "*Demo Mode: Configure `OPENAI_API_KEY` or `GEMINI_API_KEY` in `backend/.env` to enable live LLM responses for open-ended technical Q&A and debugging.*"
    )
    return summary


async def generate_chat_reply(
    db: Session,
    user: User,
    user_message: str,
    session_id: str = "default",
) -> Dict:
    ctx = build_student_context(db, user)
    history_rows = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == user.id, AIChatMessage.session_id == session_id)
        .order_by(AIChatMessage.created_at.desc())
        .limit(10)
        .all()
    )
    history = [{"role": h.role, "content": h.content} for h in reversed(history_rows)]

    provider = settings.active_ai_provider()
    system_full = f"{SYSTEM_PROMPT}\n\n### Current Student Context\n{ctx['prompt_text']}"
    reply_text = ""
    used_provider = "demo"

    if provider == "openai":
        try:
            messages = [{"role": "system", "content": system_full}]
            messages.extend(history)
            messages.append({"role": "user", "content": user_message})
            reply_text = await _call_openai(messages)
            used_provider = "openai"
        except Exception:
            reply_text = _demo_contextual_reply(user, user_message, ctx)
            used_provider = "demo-fallback"
    elif provider == "gemini":
        try:
            reply_text = await _call_gemini(system_full, user_message, history)
            used_provider = "gemini"
        except Exception:
            reply_text = _demo_contextual_reply(user, user_message, ctx)
            used_provider = "demo-fallback"
    else:
        reply_text = _demo_contextual_reply(user, user_message, ctx)
        used_provider = "demo"

    # Persist conversation
    user_msg = AIChatMessage(
        user_id=user.id,
        session_id=session_id,
        role="user",
        content=user_message,
        provider=used_provider,
    )
    assistant_msg = AIChatMessage(
        user_id=user.id,
        session_id=session_id,
        role="assistant",
        content=reply_text,
        provider=used_provider,
    )
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return {
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "provider": used_provider,
    }


def generate_wellbeing_advice(condition: str, stress: int, energy: int, sleep_hours: float, workload: int) -> str:
    """Supportive, non-medical guidance adapted to the student's check-in."""
    tips = []
    if condition == "Feeling overwhelmed":
        tips.append("Break your top task into one tiny 15-minute starter step—ignore the rest of the list for now.")
        tips.append("Take a 10-minute screen-free break and postpone any 'Can Be Postponed' tasks.")
    elif condition == "Feeling stressed":
        tips.append("Write down the top 2 things you must finish today and defer everything else to tomorrow.")
        tips.append("Try 4-4-4 box breathing for 2 minutes before opening your study materials.")
    elif condition == "Feeling tired" or energy <= 2:
        tips.append("Switch to lighter academic work (reviewing flashcards, organizing notes, or watching a short lecture).")
        tips.append("Consider a 20-minute rest or hydrate before tackling complex problems.")
    elif condition == "Feeling unmotivated":
        tips.append("Commit to the 5-minute rule: start your easiest task for 5 minutes to spark momentum.")
        tips.append("Pair your study session with a clear reward after one 25-minute Pomodoro.")
    else:
        tips.append("Great momentum! Use this productive window to tackle your highest-priority or most difficult task.")
        tips.append("Keep your energy steady by taking 5-minute breaks every 25–45 minutes.")

    if sleep_hours < 6:
        tips.append(f"You logged {sleep_hours}h of sleep—aim for an earlier bedtime tonight; rest sharply improves memory retention.")
    if workload >= 4:
        tips.append("Your perceived workload is high. Use Smart Schedule to cap realistic study hours and protect breaks.")

    if stress >= 5:
        tips.append(
            "Reminder: This platform is not a medical or mental-health diagnostic tool. If distress feels persistent or severe, "
            "please consider reaching out to a campus counselor, trusted mentor, or healthcare professional."
        )

    return " ".join(tips)


def generate_exam_strategy(exam: Examination, subject_name: str) -> Dict:
    now = datetime.now(timezone.utc)
    ed = _utc(exam.exam_date)
    days_left = max(0, (ed - now).days)
    topics = exam.topics or []
    completed = [t for t in topics if t.completed]
    unfinished = [t for t in topics if not t.completed]
    pct = round(len(completed) / len(topics) * 100, 1) if topics else 0.0

    # Rank unfinished: high importance + difficult first
    imp_rank = {"High": 3, "Medium": 2, "Low": 1}
    diff_rank = {"Difficult": 3, "Medium": 2, "Easy": 1}
    unfinished_sorted = sorted(
        unfinished,
        key=lambda t: (imp_rank.get(t.importance, 2), diff_rank.get(t.difficulty, 2)),
        reverse=True,
    )

    total_est = sum(t.estimated_minutes for t in unfinished_sorted)
    daily_target = round(total_est / max(1, days_left)) if unfinished_sorted else 30

    if not unfinished_sorted:
        headline = f"All {len(topics)} syllabus topics for {exam.title} are complete! Shift into active recall and timed mock tests."
    elif days_left <= 3:
        headline = (
            f"Urgent sprint: {exam.title} is in {days_left} day(s) with {pct}% completed. "
            f"Focus strictly on high-importance unfinished topics (~{daily_target} min/day)."
        )
    elif pct < 50:
        headline = (
            f"You have {days_left} days left and {pct}% syllabus done for {subject_name}. "
            f"Dedicate ~{daily_target} min/day to close gaps on core concepts before mock revision."
        )
    else:
        headline = (
            f"Solid progress ({pct}%) with {days_left} days remaining. "
            f"Finish remaining topics (~{daily_target} min/day) and reserve the final 2 days for revision."
        )

    priority_queue = [
        {
            "topic_id": t.id,
            "unit_name": t.unit_name,
            "title": t.title,
            "difficulty": t.difficulty,
            "importance": t.importance,
            "estimated_minutes": t.estimated_minutes,
            "recommended_action": (
                "Deep study + practice problems" if t.difficulty == "Difficult" else "Active recall summary + key questions"
            ),
        }
        for t in unfinished_sorted[:6]
    ]

    return {
        "exam_id": exam.id,
        "exam_title": exam.title,
        "days_remaining": days_left,
        "completion_percent": pct,
        "total_unfinished_minutes": total_est,
        "daily_recommended_minutes": daily_target,
        "headline": headline,
        "priority_topics": priority_queue,
        "revision_tips": [
            "Review difficult topics first when your energy is highest.",
            "Convert each unit into 5 self-test questions instead of passive rereading.",
            "Schedule at least one timed practice paper before exam day.",
        ],
    }


def generate_subtask_suggestions(task: Task) -> List[Dict]:
    base_min = max(15, task.estimated_minutes // 4)
    cat = task.category.lower()
    if "coding" in cat or "project" in cat:
        return [
            {"title": f"Review requirements & architecture for {task.title}", "estimated_minutes": base_min},
            {"title": "Implement core functionality & happy path", "estimated_minutes": max(20, base_min + 10)},
            {"title": "Handle edge cases, debug, and test thoroughly", "estimated_minutes": base_min},
            {"title": "Clean up code, write notes/README, and submit", "estimated_minutes": max(15, base_min - 5)},
        ]
    if "exam" in cat:
        return [
            {"title": f"Outline key formulas & concepts for {task.title}", "estimated_minutes": base_min},
            {"title": "Active recall review of difficult topics", "estimated_minutes": max(20, base_min + 10)},
            {"title": "Solve 5–8 important previous-year questions", "estimated_minutes": base_min},
            {"title": "Summarize weak areas for final revision", "estimated_minutes": 15},
        ]
    if "presentation" in cat:
        return [
            {"title": "Structure storyline & key slides", "estimated_minutes": base_min},
            {"title": "Design clear visuals and concise bullet points", "estimated_minutes": max(20, base_min)},
            {"title": "Write speaker notes & practice timing", "estimated_minutes": base_min},
        ]
    return [
        {"title": f"Read prompt & gather references for {task.title}", "estimated_minutes": 15},
        {"title": "Create structured outline / first draft", "estimated_minutes": max(20, base_min)},
        {"title": "Complete main section & verify details", "estimated_minutes": max(20, base_min + 10)},
        {"title": "Proofread, format, and finalize submission", "estimated_minutes": 15},
    ]
