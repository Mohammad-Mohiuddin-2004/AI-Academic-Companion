import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Edit3,
  Trash2,
  ListChecks,
  CheckCircle2,
  Circle,
  Play,
  Sparkles,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../api/client';
import {
  LoadingSpinner,
  EmptyState,
  Modal,
  PriorityBadge,
  StatusBadge,
  ProgressBar,
  formatDeadline,
} from '../components/ui';

const CATEGORIES = [
  'Assignments',
  'Homework',
  'Projects',
  'Exam preparation',
  'Coding practice',
  'Research',
  'Presentations',
  'Personal academic goals',
];

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const DIFFICULTIES = ['Easy', 'Medium', 'Difficult'];
const STATUSES = ['Not Started', 'In Progress', 'Completed'];

const EMPTY_FORM = {
  title: '',
  subject_id: '',
  description: '',
  category: 'Assignments',
  deadline: '',
  priority: 'Medium',
  estimated_minutes: 60,
  difficulty: 'Medium',
  status: 'Not Started',
  progress_percent: 0,
  weightage: '',
};

export default function TasksPage({ assignmentsOnly = false }) {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [categoryFilter, setCategoryFilter] = useState(assignmentsOnly ? 'Assignments' : '');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('deadline');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [expandedTask, setExpandedTask] = useState(null);

  const loadData = useCallback(async () => {
    try {
      setError('');
      const [taskList, subjList] = await Promise.all([
        api.listTasks({
          category: assignmentsOnly ? 'Assignments' : categoryFilter || undefined,
          priority: priorityFilter || undefined,
          status: statusFilter || undefined,
          sort_by: sortBy,
        }),
        api.listSubjects(),
      ]);
      setTasks(taskList || []);
      setSubjects(subjList || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [assignmentsOnly, categoryFilter, priorityFilter, statusFilter, sortBy]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category: assignmentsOnly ? 'Assignments' : 'Assignments',
      subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      title: t.title,
      subject_id: t.subject_id ? String(t.subject_id) : '',
      description: t.description || '',
      category: t.category,
      deadline: t.deadline ? new Date(t.deadline).toISOString().slice(0, 16) : '',
      priority: t.priority,
      estimated_minutes: t.estimated_minutes,
      difficulty: t.difficulty,
      status: t.status,
      progress_percent: t.progress_percent,
      weightage: t.weightage ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        subject_id: form.subject_id ? Number(form.subject_id) : null,
        estimated_minutes: Number(form.estimated_minutes) || 60,
        progress_percent: Number(form.progress_percent) || 0,
        deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
        weightage: form.weightage !== '' ? Number(form.weightage) : null,
      };
      if (editing) {
        await api.updateTask(editing.id, payload);
      } else {
        await api.createTask(payload);
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleComplete = async (t) => {
    const nextStatus = t.status === 'Completed' ? 'In Progress' : 'Completed';
    const nextProgress = nextStatus === 'Completed' ? 100 : Math.min(80, t.progress_percent || 50);
    await api.updateTask(t.id, { status: nextStatus, progress_percent: nextProgress });
    loadData();
  };

  const handleBreakdown = async (t) => {
    try {
      await api.breakdownTask(t.id);
      setExpandedTask(t.id);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleSubtask = async (taskId, st) => {
    await api.updateSubtask(taskId, st.id, { is_completed: !st.is_completed });
    loadData();
  };

  if (loading) return <LoadingSpinner label="Loading tasks..." />;

  const overdueCount = tasks.filter((t) => t.is_overdue).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {assignmentsOnly ? 'Assignments Manager' : 'Smart Task Manager'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {tasks.length} item(s) · {overdueCount > 0 ? `${overdueCount} overdue` : 'All deadlines on track'}
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" />
          Add {assignmentsOnly ? 'Assignment' : 'Task'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Filter & Sort Bar */}
      <div className="card p-4 flex flex-wrap gap-3 items-center">
        {!assignmentsOnly && (
          <select
            className="input w-auto min-w-[160px]"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <select
          className="input w-auto min-w-[130px]"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="">All Priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select
          className="input w-auto min-w-[130px]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          className="input w-auto min-w-[160px] ml-auto"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="deadline">Sort: Deadline</option>
          <option value="score">Sort: AI Priority Score</option>
          <option value="priority">Sort: Priority Level</option>
          <option value="created">Sort: Recently Added</option>
        </select>
      </div>

      {/* Task List */}
      {tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={assignmentsOnly ? 'No assignments yet' : 'No matching tasks'}
          description="Add your upcoming academic responsibilities so the AI recommendation engine can prioritize them."
          action={<button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Create First {assignmentsOnly ? 'Assignment' : 'Task'}</button>}
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((t) => (
            <div
              key={t.id}
              className={`card p-5 ${t.is_overdue ? 'border-l-4 border-l-rose-500' : ''} ${t.status === 'Completed' ? 'opacity-75' : ''}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    onClick={() => toggleComplete(t)}
                    className="mt-0.5 text-slate-400 hover:text-emerald-500 transition shrink-0"
                    title="Toggle completion"
                  >
                    {t.status === 'Completed' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`text-base font-bold text-slate-900 dark:text-white ${t.status === 'Completed' ? 'line-through' : ''}`}>
                        {t.title}
                      </h3>
                      {t.is_overdue && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                          <AlertTriangle className="w-3.5 h-3.5" /> Overdue
                        </span>
                      )}
                    </div>
                    {t.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{t.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.subject_color }} />
                        {t.subject_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-medium">
                        {t.category}
                      </span>
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                      <span className="text-slate-500">{t.difficulty} · {t.estimated_minutes}m</span>
                      <span className={t.is_overdue ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                        {formatDeadline(t.deadline)}
                      </span>
                      {t.weightage != null && (
                        <span className="text-slate-500 font-semibold">{t.weightage}% weight</span>
                      )}
                      {t.status !== 'Completed' && (
                        <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                          AI Score: {t.ai_priority_score}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 max-w-md flex items-center gap-3">
                      <ProgressBar value={t.progress_percent} color={t.status === 'Completed' ? 'bg-emerald-500' : 'bg-indigo-600'} />
                      <span className="text-xs font-semibold text-slate-500 w-9 text-right">{t.progress_percent}%</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {t.status !== 'Completed' && (
                    <button
                      onClick={() => navigate(`/focus?taskId=${t.id}&minutes=25`)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                      title="Start focus session"
                    >
                      <Play className="w-3.5 h-3.5" /> Focus
                    </button>
                  )}
                  <button
                    onClick={() => (t.subtasks.length > 0 ? setExpandedTask(expandedTask === t.id ? null : t.id) : handleBreakdown(t))}
                    className="btn-secondary px-3 py-1.5 text-xs text-indigo-600 dark:text-indigo-400"
                    title="Break into smaller subtasks"
                  >
                    {t.subtasks.length > 0 ? (
                      <>
                        {expandedTask === t.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        Subtasks ({t.subtasks.filter((x) => x.is_completed).length}/{t.subtasks.length})
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" /> Break Down
                      </>
                    )}
                  </button>
                  <button onClick={() => openEdit(t)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit">
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(t.id)} className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Subtasks Drawer */}
              {expandedTask === t.id && t.subtasks.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 pl-8 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Subtasks</p>
                  {t.subtasks.map((st) => (
                    <label key={st.id} className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.is_completed}
                        onChange={() => toggleSubtask(t.id, st)}
                        className="w-4 h-4 rounded accent-indigo-600"
                      />
                      <span className={st.is_completed ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                        {st.title}
                      </span>
                      <span className="text-xs text-slate-400 ml-auto">{st.estimated_minutes}m</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : `Create New ${assignmentsOnly ? 'Assignment' : 'Task'}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input
              className="input"
              required
              placeholder="e.g. DBMS Indexing Assignment"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Subject</label>
              <select
                className="input"
                value={form.subject_id}
                onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
              >
                <option value="">General</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[70px]"
              placeholder="Notes, requirements, or deliverables..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Deadline</label>
              <input
                type="datetime-local"
                className="input"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Estimated Minutes</label>
              <input
                type="number"
                min={5}
                max={1440}
                className="input"
                value={form.estimated_minutes}
                onChange={(e) => setForm({ ...form, estimated_minutes: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Difficulty</label>
              <select className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="label">Progress: {form.progress_percent}%</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                className="w-full accent-indigo-600"
                value={form.progress_percent}
                onChange={(e) => setForm({ ...form, progress_percent: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">Weightage % (optional)</label>
              <input
                type="number"
                min={0}
                max={100}
                className="input"
                placeholder="e.g. 15"
                value={form.weightage}
                onChange={(e) => setForm({ ...form, weightage: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
