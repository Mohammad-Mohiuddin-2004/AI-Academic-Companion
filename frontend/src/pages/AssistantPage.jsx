import React, { useEffect, useState, useRef } from 'react';
import { Sparkles, Send, Trash2, Bot, User as UserIcon, Loader2, Info } from 'lucide-react';
import { api } from '../api/client';
import { LoadingSpinner } from '../components/ui';

const QUICK_PROMPTS = [
  'I have only one hour. What should I study?',
  'I have three assignments and two exams next week. What should I do?',
  'Build a revision plan for my upcoming exams.',
  "I don't feel motivated to study.",
  'Break down my hardest assignment into small steps.',
];

function renderFormattedText(text) {
  const lines = (text || '').split('\n');
  return lines.map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j} className="font-semibold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={j} className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-xs font-mono">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={j} className="italic">{part.slice(1, -1)}</em>;
      }
      return <span key={j}>{part}</span>;
    });

    if (line.trim() === '') return <div key={i} className="h-2" />;
    return (
      <p key={i} className="leading-relaxed">
        {parts}
      </p>
    );
  });
}

export default function AssistantPage() {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [hist, st] = await Promise.all([api.getChatHistory(), api.getAIStatus()]);
        setMessages(hist || []);
        setStatus(st);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    setError('');
    setInput('');

    const optimisticUser = {
      id: `tmp-${Date.now()}`,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const res = await api.sendChatMessage(content);
      setMessages((prev) => [...prev, res.assistant_message]);
    } catch (err) {
      setError(err.message || 'Failed to get AI response.');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await api.clearChatHistory();
      setMessages([]);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Connecting to Academic AI Assistant..." />;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-8.5rem)] min-h-[560px]">
      {/* Chat Window */}
      <div className="lg:col-span-3 card flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Academic AI Assistant</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Context-aware • {status?.model || 'Contextual Demo Engine'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {status?.demo_mode && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Demo Mode
              </span>
            )}
            <button onClick={handleClear} title="Clear conversation" className="btn-secondary px-3 py-2 text-xs">
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3">
                <Bot className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-900 dark:text-white">How can I help you study today?</h4>
              <p className="text-sm text-slate-500 mt-1">
                I have access to your live tasks, deadlines, exams, and energy level so my advice fits your actual workload.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role !== 'user' && (
                <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm space-y-1 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 rounded-bl-sm'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  renderFormattedText(msg.content)
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div className="rounded-2xl px-4 py-3 bg-slate-100 dark:bg-slate-800/80 text-sm text-slate-500">
                Thinking with your academic context...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-5 mb-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs">
            {error}
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2"
        >
          <input
            className="input flex-1"
            placeholder="Ask about deadlines, concepts, revision plans, debugging, or stress..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary px-5">
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Right Context & Suggestions Sidebar */}
      <div className="space-y-4 overflow-y-auto">
        <div className="card p-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Try Asking
          </h4>
          <div className="space-y-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => sendMessage(q)}
                disabled={sending}
                className="w-full text-left text-xs p-3 rounded-xl bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800/50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70 transition leading-snug"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="card p-5 space-y-2">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
            <Info className="w-4 h-4" />
            AI Provider Status
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {status?.demo_mode
              ? 'Running in Contextual Demo Mode using your live database tasks & exams. Add OPENAI_API_KEY or GEMINI_API_KEY in backend/.env for open-ended LLM replies.'
              : `Connected to ${status?.provider?.toUpperCase()} (${status?.model}) with live student context injection.`}
          </p>
        </div>
      </div>
    </div>
  );
}
