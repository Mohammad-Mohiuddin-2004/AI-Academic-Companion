import React, { useEffect, useState, useCallback } from 'react';
import { HeartHandshake, Sparkles, ShieldAlert, Moon, Zap, Activity } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';
import { LoadingSpinner } from '../components/ui';

const CONDITIONS = [
  'Feeling productive',
  'Feeling tired',
  'Feeling stressed',
  'Feeling overwhelmed',
  'Feeling unmotivated',
];

export default function WellbeingPage() {
  const [checkins, setCheckins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [latestAdvice, setLatestAdvice] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    condition: 'Feeling productive',
    mood_score: 4,
    stress_level: 2,
    energy_level: 4,
    workload_level: 3,
    sleep_hours: 7.0,
    journal: '',
  });

  const load = useCallback(async () => {
    try {
      const list = await api.listCheckins();
      setCheckins(list || []);
      if (list?.[0]?.recommendation) {
        setLatestAdvice(list[0].recommendation);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await api.createCheckin({
        ...form,
        mood_score: Number(form.mood_score),
        stress_level: Number(form.stress_level),
        energy_level: Number(form.energy_level),
        workload_level: Number(form.workload_level),
        sleep_hours: Number(form.sleep_hours),
      });
      setLatestAdvice(res.recommendation);
      setForm({ ...form, journal: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading My Well-being..." />;

  const chartData = [...checkins].reverse().slice(-7).map((c) => ({
    date: new Date(c.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    stress: c.stress_level,
    energy: c.energy_level,
    sleep: c.sleep_hours,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">My Well-being</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Check in daily so your study recommendations adapt realistically to your energy and workload.
        </p>
      </div>

      {/* Non-medical disclaimer */}
      <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60 p-4 flex items-start gap-3 text-xs text-indigo-900 dark:text-indigo-200">
        <ShieldAlert className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
        <p>
          <strong>Supportive wellness note:</strong> AI Academic Companion is not a medical or mental-health diagnostic tool.
          If you experience persistent or severe distress, please reach out to a campus counselor, trusted adult, or qualified healthcare professional.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Check-in Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-3 card p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-indigo-500" /> Daily Check-in
          </h3>

          <div>
            <label className="label">How are you feeling right now?</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {CONDITIONS.map((cond) => (
                <button
                  type="button"
                  key={cond}
                  onClick={() => setForm({ ...form, condition: cond })}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                    form.condition === cond
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  {cond}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="label flex items-center justify-between">
                <span>Stress Level</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold">{form.stress_level}/5</span>
              </label>
              <input type="range" min={1} max={5} className="w-full accent-rose-500" value={form.stress_level} onChange={(e) => setForm({ ...form, stress_level: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label flex items-center justify-between">
                <span className="inline-flex items-center gap-1"><Zap className="w-3 h-3" /> Energy Level</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold">{form.energy_level}/5</span>
              </label>
              <input type="range" min={1} max={5} className="w-full accent-emerald-500" value={form.energy_level} onChange={(e) => setForm({ ...form, energy_level: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label flex items-center justify-between">
                <span className="inline-flex items-center gap-1"><Activity className="w-3 h-3" /> Workload Feel</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold">{form.workload_level}/5</span>
              </label>
              <input type="range" min={1} max={5} className="w-full accent-amber-500" value={form.workload_level} onChange={(e) => setForm({ ...form, workload_level: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label flex items-center justify-between">
                <span className="inline-flex items-center gap-1"><Moon className="w-3 h-3" /> Sleep Duration</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold">{form.sleep_hours}h</span>
              </label>
              <input type="range" min={3} max={12} step={0.5} className="w-full accent-indigo-500" value={form.sleep_hours} onChange={(e) => setForm({ ...form, sleep_hours: Number(e.target.value) })} />
            </div>
          </div>

          <div>
            <label className="label">Daily Reflection Journal (optional)</label>
            <textarea
              className="input min-h-[80px]"
              placeholder="What went well today? What's feeling heavy?"
              value={form.journal}
              onChange={(e) => setForm({ ...form, journal: e.target.value })}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto px-6">
            {submitting ? 'Saving...' : 'Save Check-in & Get Guidance'}
          </button>
        </form>

        {/* Guidance + Trend */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6 bg-gradient-to-br from-indigo-600 to-purple-700 text-white border-0">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-100 mb-2">
              <Sparkles className="w-4 h-4" /> Recommended Action
            </div>
            <p className="text-sm leading-relaxed text-white/95">
              {latestAdvice || 'Submit a quick check-in to get personalized workload and stress-balance guidance.'}
            </p>
          </div>

          <div className="card p-5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Stress vs. Energy Trend</h4>
            {chartData.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No check-ins recorded yet.</p>
            ) : (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #334155', borderRadius: '10px', color: '#fff', fontSize: '12px' }} />
                    <Line type="monotone" dataKey="energy" name="Energy" stroke="#22C55E" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="stress" name="Stress" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History */}
      {checkins.length > 0 && (
        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Recent Check-ins</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {checkins.slice(0, 6).map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{c.condition}</span>
                  <span className="text-slate-400">{new Date(c.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-xs text-slate-500">
                  Stress: <strong>{c.stress_level}/5</strong> · Energy: <strong>{c.energy_level}/5</strong> · Sleep: <strong>{c.sleep_hours}h</strong>
                </p>
                {c.journal && <p className="text-xs text-slate-600 dark:text-slate-300 italic">"{c.journal}"</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
