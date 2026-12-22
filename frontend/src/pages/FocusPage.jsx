import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Play, Pause, RotateCcw, CheckCircle2, Timer, Flame, Clock, Target } from 'lucide-react';
import { api } from '../api/client';
import { LoadingSpinner, Modal, ProgressBar } from '../components/ui';

const MODES = [
  { key: 'pomodoro', label: 'Focus (25m)', minutes: 25 },
  { key: 'short_break', label: 'Short Break (5m)', minutes: 5 },
  { key: 'long_break', label: 'Long Break (15m)', minutes: 15 },
];

export default function FocusPage() {
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({
    completed_sessions: 0,
    total_focused_hours: 0,
    today_sessions: 0,
    daily_goal_sessions: 4,
  });
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState('pomodoro');
  const [customMinutes, setCustomMinutes] = useState(Number(searchParams.get('minutes')) || 25);
  const [secondsLeft, setSecondsLeft] = useState((Number(searchParams.get('minutes')) || 25) * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(searchParams.get('taskId') || '');
  const [completedCycle, setCompletedCycle] = useState(0);

  const [finishModal, setFinishModal] = useState(false);
  const [newProgress, setNewProgress] = useState(50);
  const [sessionNotes, setSessionNotes] = useState('');
  const intervalRef = useRef(null);

  const loadData = useCallback(async () => {
    try {
      const [taskList, sessRes] = await Promise.all([api.listTasks(), api.listSessions()]);
      setTasks((taskList || []).filter((t) => t.status !== 'Completed'));
      setHistory(sessRes.sessions || []);
      setStats(sessRes.stats || stats);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current);
          setRunning(false);
          if (mode === 'pomodoro' || mode === 'custom') {
            setCompletedCycle((c) => c + 1);
            const t = tasks.find((x) => String(x.id) === String(selectedTaskId));
            setNewProgress(t ? Math.min(100, (t.progress_percent || 0) + 25) : 50);
            setFinishModal(true);
          } else {
            // Auto switch back to focus after break
            setMode('pomodoro');
            setCustomMinutes(25);
            return 25 * 60;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [running, mode, tasks, selectedTaskId]);

  const selectMode = (m) => {
    setRunning(false);
    setMode(m.key);
    setCustomMinutes(m.minutes);
    setSecondsLeft(m.minutes * 60);
  };

  const applyCustom = (mins) => {
    const val = Math.max(1, Math.min(180, Number(mins) || 25));
    setRunning(false);
    setMode('custom');
    setCustomMinutes(val);
    setSecondsLeft(val * 60);
  };

  const handleLogSession = async (updateTask = true) => {
    try {
      await api.logSession({
        task_id: selectedTaskId ? Number(selectedTaskId) : null,
        mode: mode === 'short_break' || mode === 'long_break' ? mode : 'pomodoro',
        planned_minutes: customMinutes,
        actual_minutes: Math.max(1, customMinutes - Math.floor(secondsLeft / 60)),
        completed: true,
        notes: sessionNotes,
        new_task_progress: updateTask && selectedTaskId ? Number(newProgress) : undefined,
      });
      setFinishModal(false);
      setSessionNotes('');
      // Suggest long break after 4 sessions
      if (completedCycle > 0 && completedCycle % 4 === 0) {
        selectMode(MODES[2]);
      } else {
        selectMode(MODES[0]);
      }
      loadData();
    } catch {
      setFinishModal(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing Focus Mode..." />;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const totalSec = customMinutes * 60;
  const pct = totalSec > 0 ? ((totalSec - secondsLeft) / totalSec) * 100 : 0;
  const goalPct = Math.min(100, Math.round((stats.today_sessions / Math.max(1, stats.daily_goal_sessions)) * 100));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Focus Mode & Pomodoro Timer</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Distraction-free study blocks with automatic task progress check-ins.
        </p>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold mb-1">
            <Flame className="w-4 h-4" /> Today's Goal
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.today_sessions} / {stats.daily_goal_sessions}
          </p>
          <div className="mt-2"><ProgressBar value={goalPct} /></div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold mb-1">
            <CheckCircle2 className="w-4 h-4" /> Completed Sessions
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{stats.completed_sessions}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 text-xs font-bold mb-1">
            <Clock className="w-4 h-4" /> Total Focused Hours
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{stats.total_focused_hours}h</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-bold mb-1">
            <Target className="w-4 h-4" /> Cycle
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{completedCycle % 4} / 4</p>
          <p className="text-[11px] text-slate-400">Long break after 4 sessions</p>
        </div>
      </div>

      {/* Main Timer Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-8 flex flex-col items-center justify-center text-center">
          {/* Mode Tabs */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => selectMode(m)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  mode === m.key
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Circular-feel Countdown */}
          <div className="w-56 h-56 rounded-full border-8 border-indigo-100 dark:border-slate-800 flex flex-col items-center justify-center relative mb-8 shadow-inner">
            <p className="text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {mm}:{ss}
            </p>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-500 mt-2">
              {mode === 'short_break' ? 'Short Break' : mode === 'long_break' ? 'Long Break' : 'Deep Focus'}
            </p>
          </div>

          <div className="w-full max-w-xs mb-6">
            <ProgressBar value={pct} height="h-2" />
          </div>

          {/* Task Selector */}
          <div className="w-full max-w-md mb-6">
            <label className="label text-center">Focus Task</label>
            <select
              className="input text-center"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
            >
              <option value="">Free Study Session (no task linked)</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.progress_percent}%)
                </option>
              ))}
            </select>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setRunning((r) => !r)}
              className="btn-primary px-8 py-3 text-base"
            >
              {running ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
              {running ? 'Pause' : 'Start Focus'}
            </button>
            <button
              onClick={() => {
                setRunning(false);
                setSecondsLeft(customMinutes * 60);
              }}
              className="btn-secondary px-4 py-3"
              title="Reset Timer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setRunning(false);
                const t = tasks.find((x) => String(x.id) === String(selectedTaskId));
                setNewProgress(t ? Math.min(100, (t.progress_percent || 0) + 20) : 50);
                setFinishModal(true);
              }}
              className="btn-secondary px-4 py-3 text-emerald-600 dark:text-emerald-400"
              title="Finish & Log Session"
            >
              <CheckCircle2 className="w-5 h-5" /> Log Now
            </button>
          </div>

          {/* Custom minutes */}
          <div className="flex items-center gap-2 mt-6 text-xs text-slate-500">
            <span>Custom minutes:</span>
            <input
              type="number"
              min={5}
              max={180}
              className="input w-20 py-1 text-xs text-center"
              value={customMinutes}
              onChange={(e) => applyCustom(e.target.value)}
            />
          </div>
        </div>

        {/* History */}
        <div className="card p-5 flex flex-col">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Timer className="w-4 h-4 text-indigo-500" /> Session History
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Complete your first session to start tracking focus history.</p>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[420px]">
              {history.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {s.task_title || (s.mode === 'pomodoro' ? 'Focused Study' : s.mode)}
                    </span>
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{s.actual_minutes}m</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {s.subject_name ? `${s.subject_name} · ` : ''}
                    {new Date(s.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Post-Session Check-in Modal */}
      <Modal open={finishModal} onClose={() => setFinishModal(false)} title="Great Focus Session!">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Log your study session and update task progress so the recommendation engine adapts immediately.
          </p>
          {selectedTaskId && (
            <div>
              <label className="label">Updated Task Progress: {newProgress}%</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                className="w-full accent-indigo-600"
                value={newProgress}
                onChange={(e) => setNewProgress(Number(e.target.value))}
              />
            </div>
          )}
          <div>
            <label className="label">Session Notes (optional)</label>
            <input
              className="input"
              placeholder="What did you accomplish?"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button onClick={() => setFinishModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={() => handleLogSession(true)} className="btn-primary">Save Session</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
