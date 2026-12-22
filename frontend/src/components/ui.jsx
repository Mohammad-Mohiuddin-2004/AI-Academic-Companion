import React from 'react';
import { X, Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
      <Loader2 className="w-7 h-7 animate-spin text-indigo-500 mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{title}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5">{description}</p>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className={`card w-full ${maxWidth} max-h-[90vh] overflow-y-auto shadow-2xl`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-[#111827] z-10">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function PriorityBadge({ priority }) {
  const styles = {
    Critical: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-900',
    High: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-900',
    Medium: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900',
    Low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[priority] || styles.Medium}`}>
      {priority}
    </span>
  );
}

export function TierBadge({ tier }) {
  const styles = {
    'Must Do Now': 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
    'Recommended Next': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    'Can Be Postponed': 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${styles[tier] || styles['Recommended Next']}`}>
      {tier}
    </span>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    Completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    'In Progress': 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    'Not Started': 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${styles[status] || styles['Not Started']}`}>
      {status}
    </span>
  );
}

export function ProgressBar({ value = 0, color = 'bg-indigo-600', height = 'h-2' }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`w-full ${height} rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden`}>
      <div
        className={`${height} rounded-full ${color} transition-all duration-500`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function formatDeadline(iso) {
  if (!iso) return 'No deadline';
  const d = new Date(iso);
  const now = new Date();
  const diffHours = Math.round((d - now) / (1000 * 60 * 60));
  if (diffHours < 0) return `Overdue (${Math.abs(diffHours)}h ago)`;
  if (diffHours < 24) return `In ${Math.max(1, diffHours)}h`;
  const diffDays = Math.ceil(diffHours / 24);
  if (diffDays <= 7) return `In ${diffDays}d · ${d.toLocaleDateString(undefined, { weekday: 'short' })}`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
