import React, { useEffect, useState } from 'react';
import { Sparkles, TrendingUp, Clock, CheckCircle2, Award, Timer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';
import { LoadingSpinner, ProgressBar } from '../components/ui';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.getAnalytics();
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingSpinner label="Computing academic analytics..." />;
  if (error) return <div className="card p-6 text-rose-600">{error}</div>;

  const { summary, weekly_series, monthly_series, subject_distribution, exam_progress, insights } = data;

  const kpis = [
    { label: 'Daily Productivity', value: `${summary.daily_productivity}%`, icon: TrendingUp, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400' },
    { label: 'Weekly Avg Score', value: `${summary.weekly_productivity}%`, icon: TrendingUp, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400' },
    { label: 'Total Study Hours', value: `${summary.total_study_hours}h`, icon: Clock, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400' },
    { label: 'Assignment Completion', value: `${summary.assignment_completion_rate}%`, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'On-Time Submission', value: `${summary.on_time_submission_rate}%`, icon: Award, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Focus Sessions', value: summary.completed_focus_sessions, icon: Timer, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Academic Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Real-time performance metrics computed directly from your tasks, focus sessions, and exams.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-4">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${color}`}>
              <Icon className="w-4.5 h-4.5" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white">{value}</p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* AI Insights */}
      <div className="card p-6 bg-gradient-to-r from-indigo-50/80 to-purple-50/80 dark:from-indigo-950/30 dark:to-purple-950/30 border-indigo-200/70 dark:border-indigo-900/60">
        <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-3">
          <Sparkles className="w-4 h-4" /> AI Academic Insights
        </div>
        <div className="space-y-2">
          {insights.map((text, idx) => (
            <p key={idx} className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
              • {text}
            </p>
          ))}
        </div>
      </div>

      {/* Weekly & Monthly Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Weekly Study Minutes</h3>
          <p className="text-xs text-slate-500 mb-4">Last 7 days of focused study blocks</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly_series}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                <Bar dataKey="study_minutes" name="Minutes" fill="#6366F1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Monthly Productivity Trend</h3>
          <p className="text-xs text-slate-500 mb-4">4-week trajectory of score & consistency</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly_series}>
                <defs>
                  <linearGradient id="monthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                <Area type="monotone" dataKey="productivity_score" name="Productivity" stroke="#8B5CF6" strokeWidth={2.5} fill="url(#monthGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Subject Distribution & Exam Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Subject-wise Study Distribution</h3>
          {subject_distribution.length === 0 ? (
            <p className="text-sm text-slate-400 py-12 text-center">Log study sessions to visualize subject balance.</p>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-52 h-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={subject_distribution} dataKey="minutes" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={3}>
                      {subject_distribution.map((entry) => (
                        <Cell key={entry.subject_id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #334155', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 w-full space-y-2.5">
                {subject_distribution.map((s) => (
                  <div key={s.subject_id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200 truncate">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white shrink-0 ml-2">{s.hours}h</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Examination Preparation Progress</h3>
          {exam_progress.length === 0 ? (
            <p className="text-sm text-slate-400 py-12 text-center">Add exams in Exam Planner to track readiness.</p>
          ) : (
            <div className="space-y-4">
              {exam_progress.map((ex) => (
                <div key={ex.exam_id}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-semibold text-slate-900 dark:text-white truncate">{ex.title}</span>
                    <span className="text-xs text-slate-500 shrink-0 ml-2">
                      {ex.completion_percent}% · {ex.days_remaining}d left
                    </span>
                  </div>
                  <ProgressBar
                    value={ex.completion_percent}
                    height="h-2.5"
                    color={ex.completion_percent >= 70 ? 'bg-emerald-500' : ex.completion_percent >= 40 ? 'bg-indigo-600' : 'bg-amber-500'}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
