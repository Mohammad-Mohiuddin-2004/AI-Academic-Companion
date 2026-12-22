# AI Academic Companion — Intelligent Student Life Management Platform

A production-quality, full-stack academic assistant built with **React + Vite + Tailwind CSS + Recharts** and **FastAPI + SQLAlchemy + SQLite/PostgreSQL**, powered by a transparent multi-factor priority recommendation engine and contextual AI chatbot.

---

## Features

1. **Intelligent Dashboard** — Personalized greeting, live KPIs (productivity score, pending assignments, upcoming exams, completed today, overdue tasks, available time, workload), weekly productivity chart, upcoming deadlines, and a prominent **"What Should I Do Right Now?"** recommendation hero card with live available-time & energy tuning.
2. **Academic AI Assistant** — Context-aware chatbot grounded in your live tasks, deadlines, exams, syllabus completion, and energy level. Supports **OpenAI-compatible APIs**, **Google Gemini**, and an intelligent **Contextual Demo Mode** fallback when no API key is configured.
3. **Smart Task & Assignment Manager** — Full CRUD across 8 academic categories, filtering, sorting (deadline, AI priority score, priority, newest), overdue detection, progress tracking, and one-click AI task breakdown into persisted subtasks.
4. **Examination Preparation Manager** — Exam dates, subject tags, syllabus units & topics with difficulty/revision status cycling, visual completion trackers, days remaining, and **AI Preparation Strategy** generation.
5. **Smart Schedule** — Daily, Weekly, and Monthly views with fixed commitments, daily availability configuration, realistic break-aware AI schedule generation, and manual block management.
6. **Focus Mode & Pomodoro Timer** — 25/5/15 and customizable timers, task linking, post-session progress updates, daily focus goal tracking, and session history.
7. **My Well-being** — Daily mood, stress, energy, sleep, and workload check-ins with reflection journal, supportive non-medical recommendations, and stress-vs-energy trend charts.
8. **Academic Analytics** — Real database-backed daily/weekly/monthly productivity charts, subject-wise study distribution, assignment completion & on-time submission rates, exam readiness bars, and dynamic insights.
9. **Reminders & Notifications** — Deduplicated in-app alerts for overdue tasks, upcoming deadlines, exams, and daily focus goals, plus optional browser notifications.
10. **Authentication & Data Isolation** — JWT authentication, salted PBKDF2-HMAC-SHA256 password hashing, student registration/login, and strict per-user data isolation.

---

## Quick Start (One-Click Launch on Windows)

Open the project folder and **double-click `START_APP.bat`**.

It will automatically:
1. Create the Python virtual environment and install backend dependencies (if not already done).
2. Install frontend `node_modules` (if not already done).
3. Start the **FastAPI Backend** (`http://127.0.0.1:8000`) and **React Frontend** (`http://localhost:5173`).
4. Open the application in your default web browser.

To stop both servers, double-click **`STOP_APP.bat`** or close the two terminal windows.

---

## Demo Student Account

The backend automatically seeds a realistic demo student account on first startup:
- **Email:** `demo@academic.ai`
- **Password:** `demo123`

Or click **"Try Demo Student Account"** on the login page.

---

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan & DB seed
│   │   ├── config.py            # Environment & AI provider configuration
│   │   ├── database.py          # SQLAlchemy engine & session management
│   │   ├── models.py            # All database models & relationships
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── auth.py              # JWT & PBKDF2 password hashing
│   │   ├── seed.py              # Sample demo student data
│   │   ├── services/
│   │   │   ├── recommendation.py # Multi-factor priority scoring engine
│   │   │   ├── scheduler.py      # Break-aware time-blocking generator
│   │   │   ├── ai_service.py     # OpenAI / Gemini + contextual demo fallback
│   │   │   ├── analytics.py      # DB-backed metrics & dynamic insights
│   │   │   └── notifications.py  # Deduplicated reminder generator
│   │   └── routers/              # REST API endpoints
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js        # Authenticated REST API client
    │   ├── context/             # Auth & Theme contexts
    │   ├── components/          # Layout, Sidebar, Notifications, UI primitives
    │   └── pages/               # All 10 pages + AuthPage
    ├── package.json
    └── vite.config.js
```

---

## Local Setup & Installation

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # Optional: configure PostgreSQL or LLM API keys
uvicorn app.main:app --reload --port 8000
```

Interactive API documentation is available at:
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Environment Variables (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | SQLite (`academic_companion.db`) | Set a PostgreSQL URL for production |
| `JWT_SECRET_KEY` | dev secret | Strong secret key for JWT signing |
| `AI_PROVIDER` | `auto` | `auto`, `openai`, `gemini`, or `demo` |
| `OPENAI_API_KEY` | *(empty)* | Enables OpenAI / OpenAI-compatible LLM replies |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Custom base URL for Groq, Together, Ollama, etc. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model name |
| `GEMINI_API_KEY` | *(empty)* | Enables Google Gemini REST API replies |
| `GEMINI_MODEL` | `gemini-2.0-flash` | Gemini model name |
