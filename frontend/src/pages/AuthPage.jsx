import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2, Brain, CalendarClock, ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    major: 'Computer Science',
    year_of_study: '3rd Year',
    university: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        if (form.full_name.trim().length < 2) {
          throw new Error('Please enter your full name.');
        }
        if (form.password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await register(form);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await login('demo@academic.ai', 'demo123');
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Could not sign into demo account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#111827] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full bg-purple-600/25 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-lg leading-none">AI Academic Companion</p>
            <p className="text-xs text-slate-400 mt-1">Intelligent Student Life Management</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-4xl font-extrabold leading-tight mb-5">
            Know exactly what to study next—without the stress.
          </h1>
          <p className="text-slate-300 text-base leading-relaxed mb-8">
            An intelligent academic assistant that analyzes your deadlines, exams, energy level,
            and available time to build realistic study plans and keep you on track.
          </p>

          <div className="space-y-4">
            {[
              { icon: Brain, text: 'AI Smart Priority Engine answering "What Should I Do Right Now?"' },
              { icon: CalendarClock, text: 'Break-aware daily schedules & exam syllabus trackers' },
              { icon: CheckCircle2, text: 'Contextual Academic AI Assistant for planning & revision' },
              { icon: ShieldCheck, text: 'Well-being check-ins & focus timer built for sustainable productivity' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <p className="text-sm text-slate-200">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Built with FastAPI, SQLAlchemy, React, Tailwind CSS, and Recharts.
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">AI Academic Companion</h1>
          </div>

          <div className="card p-8 shadow-xl">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'login'
                  ? 'Sign in to access your personalized academic dashboard.'
                  : 'Start organizing your courses, deadlines, and study sessions.'}
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="label">Full Name</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Priya Nair"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>
              )}

              <div>
                <label className="label">Email Address</label>
                <input
                  className="input"
                  type="email"
                  required
                  placeholder="you@university.edu"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Password</label>
                <input
                  className="input"
                  type="password"
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Major</label>
                    <input
                      className="input"
                      placeholder="Computer Science"
                      value={form.major}
                      onChange={(e) => setForm({ ...form, major: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Year</label>
                    <input
                      className="input"
                      placeholder="3rd Year"
                      value={form.year_of_study}
                      onChange={(e) => setForm({ ...form, year_of_study: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={submitting}
                  className="btn-secondary w-full py-2.5 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/60"
                >
                  <Sparkles className="w-4 h-4" />
                  Try Demo Student Account
                </button>
                <p className="text-[11px] text-center text-slate-400 mt-2">
                  Demo credentials: <code>demo@academic.ai</code> / <code>demo123</code>
                </p>
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center text-sm text-slate-500">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                }}
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
