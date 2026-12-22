import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Play,
  FileText,
  GraduationCap,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Zap,
  Activity,
  ArrowRight,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';
import {
  LoadingSpinner,
  PriorityBadge,
  TierBadge,
  ProgressBar,
  formatDeadline,
} from '../components/ui';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [availInput, setAvailInput] = useState(null);
  const [energyInput, setEnergyInput] = useState(null);
  const [adjusting, setAdjusting] = useState(false);

  const load = useCallback(async (params = {}) => {
    try {
      setError('');
      const res = await api.getDashboard(params);
      setData(res);
      if (availInput === null) setAvailInput(res.recommendations.available_minutes);
      if (energyInput === null) setEnergyInput(res.recommendations.energy_level);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [availInput, energyInput]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRecalculate = async () => {
    setAdjusting(true);
    try {
      const res = await api.getDashboard({
        available_minutes: availInput,
        energy_level: energyInput,
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setAdjusting(false);
    }
  };

  const startTask = (task) => {
    if (!task) return;
    navigate(`/focus?taskId=${task.task_id}&minutes=${task.recommended_minutes || 25}`);
  };

  if (loading) return <LoadingSpinner label="Analyzing your academic priorities..." />;
  if (error) {
    return (
      <div className="card p-6 text-rose-600 dark:text-rose-400">
        <p className="font-semibold">Unable to load dashboard</p>
        <p className="text-sm mt-1">{error}</p>
        <button onClick={() => load()} className="btn-primary mt-4">Retry</button>
      </div>
    );
  }

  const { stats, recommendations, weekly_productivity, upcoming_deadlines, upcoming_exams } = data;
  const rn = recommendations.right_now;
  const primary = rn.primary_task;

  const statCards = [
    { label: 'Productivity Score', value: `${stats.productivity_score}%`, icon: TrendingUp, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400' },
    { label: 'Pending Assignments', value: stats.pending_assignments, icon: FileText, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400' },
    { label: 'Upcoming Exams', value: stats.upcoming_exams_count, icon: GraduationCap, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400' },
    { label: 'Completed Today', value: stats.tasks_completed_today, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'Overdue Tasks', value: stats.overdue_tasks, icon: AlertTriangle, color: stats.overdue_tasks > 0 ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400' : 'text-slate-500 bg-slate-100 dark:bg-slate-800' },
    { label: 'Available Time', value: `${stats.available_study_minutes}m`, icon: Clock, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Academic Workload', value: stats.academic_workload, icon: Activity, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{data.current_date}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5">
            Welcome back, {data.welcome_name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Here is your live academic snapshot and personalized recommendation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/assistant')} className="btn-secondary">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            Ask AI Assistant
          </button>
          <button onClick={() => navigate('/tasks')} className="btn-primary">
            Manage Tasks
          </button>
        </div>
      </div>

      {/* Prominent "What Should I Do Right Now?" Hero Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#111827] via-indigo-950 to-purple-950 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur text-xs font-semibold text-indigo-200 border border-white/15">
              <Sparkles className="w-3.5 h-3.5" />
              What Should I Do Right Now?
            </div>

            <p className="text-lg sm:text-xl font-semibold leading-relaxed text-white">
              {rn.narrative}
            </p>

            {primary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-200 font-semibold">Why this matters</p>
                  <p className="text-xs text-slate-200 mt-1 leading-relaxed">{primary.why_important}</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-amber-200 font-semibold">If postponed</p>
                  <p className="text-xs text-slate-200 mt-1 leading-relaxed">{primary.if_postponed}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {primary && (
                <button
                  onClick={() => startTask(primary)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-indigo-950 font-bold text-sm hover:bg-indigo-50 transition shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Task ({primary.recommended_minutes} min)
                </button>
              )}
              <button
                onClick={() => navigate('/schedule')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition border border-white/15"
              >
                View Smart Schedule
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive tuning panel */}
          <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-4 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-200">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Tune Recommendation
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-200">Available Time</span>
                <span className="font-bold text-white">{availInput ?? stats.available_study_minutes} min</span>
              </div>
              <input
                type="range"
                min={30}
                max={360}
                step={15}
                value={availInput ?? stats.available_study_minutes}
                onChange={(e) => setAvailInput(Number(e.target.value))}
                className="w-full accent-indigo-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-200 flex items-center gap-1"><Zap className="w-3 h-3" /> Energy Level</span>
                <span className="font-bold text-white">{energyInput ?? recommendations.energy_level} / 5</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setEnergyInput(lvl)}
                    className={`py-1.5 rounded-lg text-xs font-bold transition ${
                      (energyInput ?? recommendations.energy_level) === lvl
                        ? 'bg-indigo-500 text-white shadow'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleRecalculate}
              disabled={adjusting}
              className="w-full py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold transition"
            >
              {adjusting ? 'Recalculating...' : 'Update Recommendation'}
            </button>
            {primary && (
              <p className="text-[11px] text-indigo-200/90 text-center">
                Top Priority Score: <strong>{primary.score}/100</strong> · {primary.tier}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        {statCards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-4 hover:shadow-md">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${color}`}>
              <Icon className="w-4.5 h-4.5" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white">{value}</p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{label}</p>
          </div>
        ))}
      </div>

      {/* Charts & Deadlines Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Productivity Chart */}
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Weekly Productivity</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily score based on completed tasks & focused study minutes
              </p>
            </div>
            <button onClick={() => navigate('/analytics')} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Full Analytics
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weekly_productivity}>
                <defs>
                  <linearGradient id="prodGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111827',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="productivity_score" name="Score" stroke="#6366F1" strokeWidth={2.5} fill="url(#prodGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Upcoming Deadlines</h3>
            <button onClick={() => navigate('/tasks')} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              View All
            </button>
          </div>
          {upcoming_deadlines.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No upcoming deadlines.</p>
          ) : (
            <div className="space-y-3">
              {upcoming_deadlines.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{d.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.subject_color }} />
                        {d.subject_name}
                      </p>
                    </div>
                    <PriorityBadge priority={d.priority} />
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs">
                    <span className={d.is_overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500'}>
                      {formatDeadline(d.deadline)}
                    </span>
                    <span className="text-slate-400">{d.progress_percent}%</span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={d.progress_percent} height="h-1.5" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Priority Recommendations Board (3 Tiers) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[
          { title: 'Must Do Now', items: recommendations.must_do_now, accent: 'border-t-4 border-t-rose-500' },
          { title: 'Recommended Next', items: recommendations.recommended_next, accent: 'border-t-4 border-t-indigo-500' },
          { title: 'Can Be Postponed', items: recommendations.can_be_postponed, accent: 'border-t-4 border-t-slate-400' },
        ].map(({ title, items, accent }) => (
          <div key={title} className={`card p-5 ${accent}`}>
            <div className="flex items-center justify-between mb-4">
              <TierBadge tier={title} />
              <span className="text-xs font-bold text-slate-400">{items.length}</span>
            </div>
            {items.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No tasks in this tier right now.</p>
            ) : (
              <div className="space-y-3">
                {items.slice(0, 4).map((t) => (
                  <div key={t.task_id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">{t.title}</p>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">{t.score}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.why_important}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-medium text-slate-500">{t.recommended_minutes} min session</span>
                      <button
                        onClick={() => startTask(t)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" /> Start
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Upcoming Exams Strip */}
      {upcoming_exams.length > 0 && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Upcoming Examinations</h3>
            <button onClick={() => navigate('/exams')} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Open Exam Planner
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcoming_exams.map((ex) => (
              <div key={ex.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {ex.days_remaining}d left
                  </span>
                  <span className="text-xs font-semibold text-slate-500">{ex.completion_percent}%</span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{ex.title}</p>
                <p className="text-xs text-slate-500 truncate mb-3">{ex.subject_name}</p>
                <ProgressBar
                  value={ex.completion_percent}
                  color={ex.completion_percent < 50 ? 'bg-amber-500' : 'bg-emerald-500'}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
