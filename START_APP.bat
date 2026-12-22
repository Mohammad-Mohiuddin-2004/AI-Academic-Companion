@echo off
title AI Academic Companion - Launcher
cd /d "%~dp0"

echo ========================================================
echo   AI Academic Companion - Starting Application...
echo ========================================================
echo.

:: 1. Ensure Backend Virtual Environment Exists
if not exist "backend\venv\Scripts\python.exe" (
    echo [1/4] Setting up Python virtual environment...
    python -m venv "backend\venv"
    if errorlevel 1 (
        echo ERROR: Python was not found. Please install Python 3.10+ and add it to PATH.
        pause
        exit /b 1
    )
    echo [1/4] Installing backend dependencies...
    "backend\venv\Scripts\pip.exe" install -r "backend\requirements.txt"
) else (
    echo [1/4] Backend environment ready.
)

:: 2. Ensure Frontend node_modules Exists
if not exist "frontend\node_modules" (
    echo [2/4] Installing frontend dependencies...
    cd /d "%~dp0frontend"
    call npm install
    if errorlevel 1 (
        echo ERROR: Node.js / npm was not found. Please install Node.js 18+ and retry.
        pause
        exit /b 1
    )
    cd /d "%~dp0"
) else (
    echo [2/4] Frontend environment ready.
)

:: 3. Start Backend Server (port 8000) in a new window
echo [3/4] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "AI Academic Companion - Backend" cmd /k "cd /d ""%~dp0backend"" && .\venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload"

:: 4. Start Frontend Server (port 5173) in a new window
echo [4/4] Starting React Frontend on http://localhost:5173 ...
start "AI Academic Companion - Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm run dev -- --port 5173"

:: Wait briefly and open browser
echo.
echo Waiting for servers to start...
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo ========================================================
echo   AI Academic Companion is running!
echo   Frontend: http://localhost:5173
echo   API Docs: http://127.0.0.1:8000/docs
echo.
echo   Demo Login: demo@academic.ai / demo123
echo   To stop both servers, run STOP_APP.bat or close the
echo   Backend and Frontend terminal windows.
echo ========================================================
echo.
pause
