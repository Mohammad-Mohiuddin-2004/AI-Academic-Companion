import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  GraduationCap,
  Trash2,
  Sparkles,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Calendar,
  MapPin,
} from 'lucide-react';
import { api } from '../api/client';
import { LoadingSpinner, EmptyState, Modal, ProgressBar } from '../components/ui';

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [examModal, setExamModal] = useState(false);
  const [topicModalExam, setTopicModalExam] = useState(null);
  const [strategyData, setStrategyData] = useState(null);
  const [strategyOpen, setStrategyOpen] = useState(false);

  const [examForm, setExamForm] = useState({
    title: '',
    subject_id: '',
    exam_date: '',
    location: '',
    total_marks: 100,
    target_score: 85,
    notes: '',
  });
  const [topicForm, setTopicForm] = useState({
    unit_name: 'Unit 1',
    title: '',
    difficulty: 'Medium',
    importance: 'High',
    estimated_minutes: 45,
  });

  const load = useCallback(async () => {
    try {
      setError('');
      const [exList, subjList] = await Promise.all([api.listExams(), api.listSubjects()]);
      setExams(exList || []);
      setSubjects(subjList || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    try {
      await api.createExam({
        ...examForm,
        subject_id: examForm.subject_id ? Number(examForm.subject_id) : null,
        exam_date: new Date(examForm.exam_date).toISOString(),
        total_marks: Number(examForm.total_marks) || 100,
        target_score: Number(examForm.target_score) || 85,
      });
      setExamModal(false);
      setExamForm({ title: '', subject_id: '', exam_date: '', location: '', total_marks: 100, target_score: 85, notes: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteExam = async (id) => {
    await api.deleteExam(id);
    load();
  };

  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (!topicModalExam) return;
    try {
      await api.addTopic(topicModalExam.id, {
        ...topicForm,
        estimated_minutes: Number(topicForm.estimated_minutes) || 45,
      });
      setTopicModalExam(null);
      setTopicForm({ unit_name: 'Unit 1', title: '', difficulty: 'Medium', importance: 'High', estimated_minutes: 45 });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleTopic = async (examId, topic) => {
    await api.updateTopic(examId, topic.id, {
      completed: !topic.completed,
      revision_status: !topic.completed ? 'First Revision' : 'Not Revised',
    });
    load();
  };

  const cycleRevision = async (examId, topic) => {
    const order = ['Not Revised', 'First Revision', 'Mastered'];
    const next = order[(order.indexOf(topic.revision_status) + 1) % order.length];
    await api.updateTopic(examId, topic.id, {
      revision_status: next,
      revision_count: (topic.revision_count || 0) + 1,
      completed: next !== 'Not Revised' ? true : topic.completed,
    });
    load();
  };

  const deleteTopic = async (examId, topicId) => {
    await api.deleteTopic(examId, topicId);
    load();
  };

  const openStrategy = async (exam) => {
    try {
      const res = await api.getExamStrategy(exam.id);
      setStrategyData(res);
      setStrategyOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading examination planner..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Examination Preparation Manager</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track exam dates, syllabus completion, topic difficulty, and AI-prioritized revision strategies.
          </p>
        </div>
        <button
          onClick={() => {
            setExamForm({ ...examForm, subject_id: subjects[0]?.id ? String(subjects[0].id) : '' });
            setExamModal(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> Add Examination
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {exams.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No examinations added"
          description="Add your upcoming exams and syllabus units to generate personalized revision plans."
          action={<button onClick={() => setExamModal(true)} className="btn-primary"><Plus className="w-4 h-4" /> Add First Exam</button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {exams.map((ex) => (
            <div key={ex.id} className="card p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: ex.subject_color }}
                    >
                      {ex.subject_name}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      ex.days_remaining <= 3
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                        : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    }`}>
                      {ex.days_remaining} day(s) remaining
                    </span>
                    {ex.needs_attention && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" /> Needs Attention
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">{ex.title}</h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(ex.exam_date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                    {ex.location && (
                      <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {ex.location}</span>
                    )}
                    <span>Target: {ex.target_score}/{ex.total_marks}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => openStrategy(ex)} className="btn-primary text-xs px-3.5 py-2">
                    <Sparkles className="w-3.5 h-3.5" /> Generate Strategy
                  </button>
                  <button onClick={() => setTopicModalExam(ex)} className="btn-secondary text-xs px-3.5 py-2">
                    <Plus className="w-3.5 h-3.5" /> Add Topic
                  </button>
                  <button onClick={() => handleDeleteExam(ex.id)} className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Syllabus Completion Tracker */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Syllabus Completion ({ex.topics.filter((t) => t.completed).length}/{ex.topics.length} topics)
                  </span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{ex.completion_percent}%</span>
                </div>
                <ProgressBar
                  value={ex.completion_percent}
                  height="h-2.5"
                  color={ex.completion_percent >= 75 ? 'bg-emerald-500' : ex.completion_percent >= 45 ? 'bg-indigo-600' : 'bg-amber-500'}
                />
              </div>

              {/* Topics Table */}
              {ex.topics.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-hidden">
                  {ex.topics.map((tp) => (
                    <div key={tp.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-4 py-3 bg-slate-50/50 dark:bg-slate-900/40">
                      <button onClick={() => toggleTopic(ex.id, tp)} className="text-slate-400 hover:text-emerald-500 transition shrink-0">
                        {tp.completed ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${tp.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          <span className="text-xs font-bold text-indigo-500 mr-2">{tp.unit_name}</span>
                          {tp.title}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        tp.difficulty === 'Difficult'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : tp.difficulty === 'Medium'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}>
                        {tp.difficulty}
                      </span>
                      <button
                        onClick={() => cycleRevision(ex.id, tp)}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition"
                        title="Click to cycle revision status"
                      >
                        {tp.revision_status}
                      </button>
                      <span className="text-xs text-slate-400 w-10 text-right">{tp.estimated_minutes}m</span>
                      <button onClick={() => deleteTopic(ex.id, tp.id)} className="text-slate-400 hover:text-rose-500 p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Exam Modal */}
      <Modal open={examModal} onClose={() => setExamModal(false)} title="Add Examination">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div>
            <label className="label">Exam Title *</label>
            <input className="input" required placeholder="e.g. DBMS Midterm Examination" value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Subject</label>
              <select className="input" value={examForm.subject_id} onChange={(e) => setExamForm({ ...examForm, subject_id: e.target.value })}>
                <option value="">General</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Exam Date *</label>
              <input type="datetime-local" required className="input" value={examForm.exam_date} onChange={(e) => setExamForm({ ...examForm, exam_date: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Location</label>
              <input className="input" placeholder="Room 302" value={examForm.location} onChange={(e) => setExamForm({ ...examForm, location: e.target.value })} />
            </div>
            <div>
              <label className="label">Total Marks</label>
              <input type="number" className="input" value={examForm.total_marks} onChange={(e) => setExamForm({ ...examForm, total_marks: e.target.value })} />
            </div>
            <div>
              <label className="label">Target Score</label>
              <input type="number" className="input" value={examForm.target_score} onChange={(e) => setExamForm({ ...examForm, target_score: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input min-h-[70px]" value={examForm.notes} onChange={(e) => setExamForm({ ...examForm, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setExamModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Exam</button>
          </div>
        </form>
      </Modal>

      {/* Add Syllabus Topic Modal */}
      <Modal open={!!topicModalExam} onClose={() => setTopicModalExam(null)} title={`Add Syllabus Topic — ${topicModalExam?.title || ''}`}>
        <form onSubmit={handleAddTopic} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Unit</label>
              <input className="input" required value={topicForm.unit_name} onChange={(e) => setTopicForm({ ...topicForm, unit_name: e.target.value })} />
            </div>
            <div className="col-span-2">
              <label className="label">Topic Title *</label>
              <input className="input" required placeholder="e.g. Concurrency Control & 2PL" value={topicForm.title} onChange={(e) => setTopicForm({ ...topicForm, title: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Difficulty</label>
              <select className="input" value={topicForm.difficulty} onChange={(e) => setTopicForm({ ...topicForm, difficulty: e.target.value })}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Difficult">Difficult</option>
              </select>
            </div>
            <div>
              <label className="label">Importance</label>
              <select className="input" value={topicForm.importance} onChange={(e) => setTopicForm({ ...topicForm, importance: e.target.value })}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="label">Est. Minutes</label>
              <input type="number" min={5} className="input" value={topicForm.estimated_minutes} onChange={(e) => setTopicForm({ ...topicForm, estimated_minutes: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setTopicModalExam(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Add Topic</button>
          </div>
        </form>
      </Modal>

      {/* AI Strategy Modal */}
      <Modal open={strategyOpen} onClose={() => setStrategyOpen(false)} title="AI Preparation Strategy" maxWidth="max-w-xl">
        {strategyData && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900">
              <p className="text-sm font-semibold text-indigo-950 dark:text-indigo-100 leading-relaxed">
                {strategyData.headline}
              </p>
              <div className="flex flex-wrap gap-4 mt-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <span>Days Left: {strategyData.days_remaining}</span>
                <span>Completed: {strategyData.completion_percent}%</span>
                <span>Daily Target: ~{strategyData.daily_recommended_minutes} min/day</span>
              </div>
            </div>

            {strategyData.priority_topics?.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Priority Unfinished Topics</h4>
                <div className="space-y-2">
                  {strategyData.priority_topics.map((tp) => (
                    <div key={tp.topic_id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{tp.unit_name}: {tp.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{tp.recommended_action}</p>
                      </div>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">{tp.estimated_minutes}m</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Study Tips</h4>
              <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {strategyData.revision_tips.map((tip) => <li key={tip}>{tip}</li>)}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
