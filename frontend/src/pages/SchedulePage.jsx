import React, { useEffect, useState, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  CalendarClock,
  Coffee,
  BookOpen,
  Clock,
  Sliders,
} from 'lucide-react';
import { api } from '../api/client';
import { LoadingSpinner, Modal } from '../components/ui';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const BLOCK_STYLES = {
  study: 'border-l-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/25',
  exam_prep: 'border-l-purple-500 bg-purple-50/50 dark:bg-purple-950/25',
  break: 'border-l-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/25',
  commitment: 'border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/25',
  review: 'border-l-sky-500 bg-sky-50/50 dark:bg-sky-950/25',
};

export default function SchedulePage() {
  const [view, setView] = useState('daily'); // daily | weekly | monthly
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const [availModal, setAvailModal] = useState(false);
  const [avail, setAvail] = useState({
    start_hour: '09:00',
    end_hour: '21:00',
    available_minutes: 240,
    include_breaks: true,
    fixed_commitments: [],
  });
  const [newCommitment, setNewCommitment] = useState({ title: '', start_time: '14:00', end_time: '15:00' });

  const [addBlockModal, setAddBlockModal] = useState(false);
  const [blockForm, setBlockForm] = useState({
    date: todayIso(),
    title: '',
    block_type: 'study',
    start_time: '10:00',
    end_time: '10:45',
    priority: 'Medium',
    notes: '',
  });

  const loadSchedule = useCallback(async () => {
    try {
      setError('');
      let start = selectedDate;
      let end = selectedDate;
      if (view === 'weekly') {
        start = selectedDate;
        end = addDays(selectedDate, 6);
      } else if (view === 'monthly') {
        const d = new Date(`${selectedDate}T12:00:00`);
        start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
        end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
      }
      const [list, cfg] = await Promise.all([
        api.getSchedule(start, end),
        api.getAvailability(selectedDate),
      ]);
      setBlocks(list || []);
      setAvail(cfg);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, view]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await api.generateSchedule(selectedDate);
      await loadSchedule();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    try {
      await api.saveAvailability({
        date: selectedDate,
        ...avail,
        available_minutes: Number(avail.available_minutes) || 240,
      });
      setAvailModal(false);
      await loadSchedule();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateBlock = async (e) => {
    e.preventDefault();
    try {
      await api.createScheduleBlock(blockForm);
      setAddBlockModal(false);
      setBlockForm({ ...blockForm, title: '', notes: '' });
      loadSchedule();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleBlock = async (b) => {
    await api.updateScheduleBlock(b.id, { completed: !b.completed });
    loadSchedule();
  };

  const deleteBlock = async (id) => {
    await api.deleteScheduleBlock(id);
    loadSchedule();
  };

  if (loading) return <LoadingSpinner label="Loading your smart schedule..." />;

  const dayStudyMinutes = blocks
    .filter((b) => b.date === selectedDate && (b.block_type === 'study' || b.block_type === 'exam_prep'))
    .reduce((sum, b) => sum + b.duration_minutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Smart Schedule</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Break-aware time-blocking tailored to your deadlines, availability, and energy.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setAvailModal(true)} className="btn-secondary">
            <Sliders className="w-4 h-4" /> Availability
          </button>
          <button
            onClick={() => {
              setBlockForm({ ...blockForm, date: selectedDate });
              setAddBlockModal(true);
            }}
            className="btn-secondary"
          >
            <Plus className="w-4 h-4" /> Add Block
          </button>
          <button onClick={handleGenerate} disabled={generating} className="btn-primary">
            <Sparkles className="w-4 h-4" />
            {generating ? 'Generating...' : 'Generate AI Schedule'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Controls Bar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {['daily', 'weekly', 'monthly'].map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                view === v
                  ? 'bg-indigo-600 text-white shadow'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input
            type="date"
            className="input w-auto py-1.5 text-xs"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
            Planned Study: <strong className="text-indigo-600 dark:text-indigo-400">{dayStudyMinutes}m</strong> / {avail.available_minutes}m
          </span>
        </div>
      </div>

      {/* Daily Timeline */}
      {view === 'daily' && (
        <div className="space-y-3">
          {blocks.filter((b) => b.date === selectedDate).length === 0 ? (
            <div className="card p-10 text-center">
              <CalendarClock className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
              <h3 className="font-bold text-slate-900 dark:text-white">No blocks scheduled for {selectedDate}</h3>
              <p className="text-sm text-slate-500 mt-1 mb-4">
                Let the AI build a realistic, break-aware plan from your live tasks and exams.
              </p>
              <button onClick={handleGenerate} className="btn-primary">
                <Sparkles className="w-4 h-4" /> Generate AI Schedule
              </button>
            </div>
          ) : (
            blocks
              .filter((b) => b.date === selectedDate)
              .map((b) => (
                <div
                  key={b.id}
                  className={`card p-4 border-l-4 flex items-center gap-4 ${BLOCK_STYLES[b.block_type] || BLOCK_STYLES.study} ${b.completed ? 'opacity-65' : ''}`}
                >
                  <div className="w-20 shrink-0 text-center">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{b.start_time}</p>
                    <p className="text-[11px] text-slate-500">{b.end_time}</p>
                  </div>
                  <button onClick={() => toggleBlock(b)} className="text-slate-400 hover:text-emerald-500 shrink-0">
                    {b.completed ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {b.block_type === 'break' ? (
                        <Coffee className="w-4 h-4 text-emerald-600" />
                      ) : b.block_type === 'commitment' ? (
                        <Clock className="w-4 h-4 text-amber-600" />
                      ) : (
                        <BookOpen className="w-4 h-4 text-indigo-600" />
                      )}
                      <h4 className={`text-sm font-bold text-slate-900 dark:text-white ${b.completed ? 'line-through' : ''}`}>
                        {b.title}
                      </h4>
                      {b.is_ai_generated && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          AI
                        </span>
                      )}
                    </div>
                    {b.notes && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{b.notes}</p>}
                  </div>
                  <span className="text-xs font-semibold text-slate-500 shrink-0">{b.duration_minutes}m</span>
                  <button onClick={() => deleteBlock(b.id)} className="p-1.5 text-slate-400 hover:text-rose-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
          )}
        </div>
      )}

      {/* Weekly Planner */}
      {view === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i)).map((d) => {
            const dayBlocks = blocks.filter((b) => b.date === d);
            const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            return (
              <div key={d} className="card p-3.5 space-y-2 min-h-[180px]">
                <button
                  onClick={() => { setSelectedDate(d); setView('daily'); }}
                  className="text-xs font-bold text-slate-900 dark:text-white hover:text-indigo-500 block"
                >
                  {label}
                </button>
                {dayBlocks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 pt-4">No sessions</p>
                ) : (
                  dayBlocks.map((b) => (
                    <div key={b.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border-l-2 border-l-indigo-500 text-[11px]">
                      <p className="font-bold text-slate-800 dark:text-slate-100 truncate">{b.title}</p>
                      <p className="text-slate-500">{b.start_time} · {b.duration_minutes}m</p>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Monthly Calendar */}
      {view === 'monthly' && (() => {
        const d = new Date(`${selectedDate}T12:00:00`);
        const year = d.getFullYear();
        const month = d.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const firstDay = new Date(year, month, 1).getDay();
        const cells = Array.from({ length: firstDay }, () => null).concat(
          Array.from({ length: daysInMonth }, (_, i) => i + 1)
        );
        return (
          <div className="card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              {d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h3>
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {cells.map((dayNum, idx) => {
                if (!dayNum) return <div key={`empty-${idx}`} />;
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const dayBlocks = blocks.filter((b) => b.date === iso);
                return (
                  <button
                    key={iso}
                    onClick={() => { setSelectedDate(iso); setView('daily'); }}
                    className={`p-2 rounded-xl border text-left min-h-[70px] transition ${
                      iso === selectedDate
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                        : 'border-slate-200/70 dark:border-slate-800 hover:border-indigo-400'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{dayNum}</p>
                    {dayBlocks.length > 0 && (
                      <p className="mt-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {dayBlocks.length} block(s)
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Availability & Fixed Commitments Modal */}
      <Modal open={availModal} onClose={() => setAvailModal(false)} title={`Daily Availability (${selectedDate})`}>
        <form onSubmit={handleSaveAvailability} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Day Start</label>
              <input type="time" className="input" value={avail.start_hour} onChange={(e) => setAvail({ ...avail, start_hour: e.target.value })} />
            </div>
            <div>
              <label className="label">Day End</label>
              <input type="time" className="input" value={avail.end_hour} onChange={(e) => setAvail({ ...avail, end_hour: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Max Study Time: {avail.available_minutes} minutes</label>
            <input
              type="range"
              min={60}
              max={600}
              step={15}
              className="w-full accent-indigo-600"
              value={avail.available_minutes}
              onChange={(e) => setAvail({ ...avail, available_minutes: Number(e.target.value) })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              className="accent-indigo-600 w-4 h-4"
              checked={avail.include_breaks}
              onChange={(e) => setAvail({ ...avail, include_breaks: e.target.checked })}
            />
            Automatically schedule short recharge breaks
          </label>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
            <label className="label">Fixed Commitments (Lectures, Labs, etc.)</label>
            {avail.fixed_commitments?.map((c, i) => (
              <div key={i} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                <span className="font-semibold">{c.title} ({c.start_time}–{c.end_time})</span>
                <button
                  type="button"
                  onClick={() => setAvail({ ...avail, fixed_commitments: avail.fixed_commitments.filter((_, idx) => idx !== i) })}
                  className="text-rose-500"
                >
                  Remove
                </button>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2">
              <input className="input col-span-3" placeholder="Commitment title (e.g. OS Lecture)" value={newCommitment.title} onChange={(e) => setNewCommitment({ ...newCommitment, title: e.target.value })} />
              <input type="time" className="input" value={newCommitment.start_time} onChange={(e) => setNewCommitment({ ...newCommitment, start_time: e.target.value })} />
              <input type="time" className="input" value={newCommitment.end_time} onChange={(e) => setNewCommitment({ ...newCommitment, end_time: e.target.value })} />
              <button
                type="button"
                onClick={() => {
                  if (!newCommitment.title.trim()) return;
                  setAvail({ ...avail, fixed_commitments: [...(avail.fixed_commitments || []), newCommitment] });
                  setNewCommitment({ title: '', start_time: '14:00', end_time: '15:00' });
                }}
                className="btn-secondary text-xs"
              >
                + Add
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setAvailModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Availability</button>
          </div>
        </form>
      </Modal>

      {/* Manual Block Modal */}
      <Modal open={addBlockModal} onClose={() => setAddBlockModal(false)} title="Add Schedule Block">
        <form onSubmit={handleCreateBlock} className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input className="input" required value={blockForm.title} onChange={(e) => setBlockForm({ ...blockForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input type="date" className="input" value={blockForm.date} onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })} />
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={blockForm.block_type} onChange={(e) => setBlockForm({ ...blockForm, block_type: e.target.value })}>
                <option value="study">Study Session</option>
                <option value="exam_prep">Exam Prep</option>
                <option value="break">Break</option>
                <option value="commitment">Fixed Commitment</option>
                <option value="review">Review</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Start Time</label>
              <input type="time" className="input" value={blockForm.start_time} onChange={(e) => setBlockForm({ ...blockForm, start_time: e.target.value })} />
            </div>
            <div>
              <label className="label">End Time</label>
              <input type="time" className="input" value={blockForm.end_time} onChange={(e) => setBlockForm({ ...blockForm, end_time: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <input className="input" value={blockForm.notes} onChange={(e) => setBlockForm({ ...blockForm, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setAddBlockModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Add Block</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
