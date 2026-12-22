import React, { useEffect, useState } from 'react';
import { Save, Plus, Trash2, Bell, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const COLOR_OPTIONS = ['#6366F1', '#8B5CF6', '#0EA5E9', '#22C55E', '#F59E0B', '#EF4444', '#EC4899'];

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    major: user?.major || '',
    year_of_study: user?.year_of_study || '',
    university: user?.university || '',
    daily_available_minutes: user?.daily_available_minutes || 240,
    preferred_study_time: user?.preferred_study_time || 'morning',
    focus_duration_minutes: user?.focus_duration_minutes || 25,
    short_break_minutes: user?.short_break_minutes || 5,
    long_break_minutes: user?.long_break_minutes || 15,
    daily_focus_goal_sessions: user?.daily_focus_goal_sessions || 4,
    browser_notifications_enabled: user?.browser_notifications_enabled || false,
  });
  const [subjects, setSubjects] = useState([]);
  const [newSubj, setNewSubj] = useState({ name: '', code: '', color: '#6366F1', credits: 3 });
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.listSubjects().then(setSubjects).catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    try {
      const updated = await api.updateMe({
        ...form,
        daily_available_minutes: Number(form.daily_available_minutes),
        focus_duration_minutes: Number(form.focus_duration_minutes),
        short_break_minutes: Number(form.short_break_minutes),
        long_break_minutes: Number(form.long_break_minutes),
        daily_focus_goal_sessions: Number(form.daily_focus_goal_sessions),
      });
      setUser(updated);
      setSavedMsg('Preferences saved successfully.');
      setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    if (!newSubj.name.trim()) return;
    try {
      const created = await api.createSubject({
        ...newSubj,
        credits: Number(newSubj.credits) || 3,
      });
      setSubjects((prev) => [...prev, created]);
      setNewSubj({ name: '', code: '', color: '#6366F1', credits: 3 });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteSubject = async (id) => {
    await api.deleteSubject(id);
    setSubjects((prev) => prev.filter((s) => s.id !== id));
  };

  const requestBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      setError('Browser notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    const enabled = perm === 'granted';
    setForm((f) => ({ ...f, browser_notifications_enabled: enabled }));
    if (enabled) {
      new Notification('AI Academic Companion', {
        body: 'Browser reminders are now enabled for your upcoming deadlines!',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your profile, study preferences, focus defaults, and subjects.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {savedMsg}
        </div>
      )}

      {/* Profile & Preferences */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-5">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">Profile & Study Preferences</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Full Name</label>
            <input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="label">University</label>
            <input className="input" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} />
          </div>
          <div>
            <label className="label">Major</label>
            <input className="input" value={form.major} onChange={(e) => setForm({ ...form, major: e.target.value })} />
          </div>
          <div>
            <label className="label">Year of Study</label>
            <input className="input" value={form.year_of_study} onChange={(e) => setForm({ ...form, year_of_study: e.target.value })} />
          </div>
          <div>
            <label className="label">Daily Available Study Time (min)</label>
            <input type="number" min={30} max={960} className="input" value={form.daily_available_minutes} onChange={(e) => setForm({ ...form, daily_available_minutes: e.target.value })} />
          </div>
          <div>
            <label className="label">Preferred Study Time</label>
            <select className="input" value={form.preferred_study_time} onChange={(e) => setForm({ ...form, preferred_study_time: e.target.value })}>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="label">Focus (min)</label>
            <input type="number" min={10} max={120} className="input" value={form.focus_duration_minutes} onChange={(e) => setForm({ ...form, focus_duration_minutes: e.target.value })} />
          </div>
          <div>
            <label className="label">Short Break</label>
            <input type="number" min={1} max={30} className="input" value={form.short_break_minutes} onChange={(e) => setForm({ ...form, short_break_minutes: e.target.value })} />
          </div>
          <div>
            <label className="label">Long Break</label>
            <input type="number" min={5} max={60} className="input" value={form.long_break_minutes} onChange={(e) => setForm({ ...form, long_break_minutes: e.target.value })} />
          </div>
          <div>
            <label className="label">Daily Goal (Sessions)</label>
            <input type="number" min={1} max={20} className="input" value={form.daily_focus_goal_sessions} onChange={(e) => setForm({ ...form, daily_focus_goal_sessions: e.target.value })} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={requestBrowserNotifications} className="btn-secondary text-xs">
            <Bell className="w-4 h-4" />
            {form.browser_notifications_enabled ? 'Browser Reminders Enabled' : 'Enable Browser Reminders'}
          </button>
          <button type="submit" className="btn-primary">
            <Save className="w-4 h-4" /> Save Preferences
          </button>
        </div>
      </form>

      {/* Subjects Manager */}
      <div className="card p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">Manage Subjects</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {subjects.map((s) => (
            <div key={s.id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{s.name}</p>
                  <p className="text-[11px] text-slate-500">{s.code || 'SUB'} · {s.credits} credits</p>
                </div>
              </div>
              <button onClick={() => handleDeleteSubject(s.id)} className="text-slate-400 hover:text-rose-500 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddSubject} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <input className="input sm:col-span-5" required placeholder="Subject name" value={newSubj.name} onChange={(e) => setNewSubj({ ...newSubj, name: e.target.value })} />
          <input className="input sm:col-span-2" placeholder="Code" value={newSubj.code} onChange={(e) => setNewSubj({ ...newSubj, code: e.target.value })} />
          <select className="input sm:col-span-2" value={newSubj.color} onChange={(e) => setNewSubj({ ...newSubj, color: e.target.value })}>
            {COLOR_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="number" min={1} max={10} className="input sm:col-span-1" value={newSubj.credits} onChange={(e) => setNewSubj({ ...newSubj, credits: e.target.value })} />
          <button type="submit" className="btn-primary sm:col-span-2">
            <Plus className="w-4 h-4" /> Add
          </button>
        </form>
      </div>
    </div>
  );
}
