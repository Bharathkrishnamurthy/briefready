import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  Plus,
  Trash2,
  Eye,
  ListChecks,
} from 'lucide-react';
import { formatClientEmail } from '../utils/formatters.js';

const RISK_STYLES = {
  high: 'border-rose-200 bg-rose-50 text-rose-800',
  medium: 'border-amber-200 bg-amber-50 text-amber-800',
  low: 'border-zinc-200 bg-zinc-100 text-zinc-700',
};

export default function ClientQuestions({
  questions,
  emailSubject,
  projectTitle,
  onSubjectChange,
  onToggleInclude,
  onUpdateQuestion,
  onAddQuestion,
  onRemoveQuestion,
  onCopyEmail,
}) {
  const [newQuestion, setNewQuestion] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  const includedCount = questions.filter((q) => q.included).length;

  const emailPreview = useMemo(
    () => formatClientEmail({ subject: emailSubject, projectTitle, questions }),
    [emailSubject, projectTitle, questions],
  );

  const handleCopy = () => {
    onCopyEmail(emailPreview);
    setCopied(true);
    window.clearTimeout(window.__emailCopyTimer);
    window.__emailCopyTimer = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    onAddQuestion(newQuestion.trim());
    setNewQuestion('');
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#FCFBF8] px-3.5 py-2.5 no-print">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-zinc-100/80 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                !showPreview ? 'bg-white text-ink shadow-sm' : 'text-zinc-600'
              }`}
            >
              <ListChecks className="h-3 w-3" />
              Edit ({includedCount})
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                showPreview ? 'bg-white text-ink shadow-sm' : 'text-zinc-600'
              }`}
            >
              <Eye className="h-3 w-3" />
              Email preview
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition ${
            copied ? 'bg-emerald-600 hover:bg-emerald-600' : 'bg-zinc-900 hover:bg-zinc-800'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy as Email
            </>
          )}
        </button>
      </div>

      {/* Subject Line */}
      <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
        <Mail className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
        <span className="text-[11px] font-medium text-zinc-500 shrink-0">Subject:</span>
        <input
          type="text"
          value={emailSubject}
          onChange={(e) => onSubjectChange(e.target.value)}
          className="flex-1 bg-transparent text-xs font-medium text-ink focus:outline-none"
        />
      </div>

      {showPreview ? (
        <div className="rounded-xl border border-line bg-[#FCFBF8] p-4">
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-800">
            {emailPreview}
          </pre>
        </div>
      ) : (
        <>
          <form onSubmit={handleAdd} className="flex gap-2 no-print">
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Add a custom clarification question..."
              className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-900/5"
            />
            <button
              type="submit"
              disabled={!newQuestion.trim()}
              className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-ink hover:border-zinc-400 disabled:opacity-40 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className={`rounded-xl border p-3 transition ${
                  q.included ? 'border-line bg-white' : 'border-zinc-200/70 bg-zinc-50/70 opacity-70'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={q.included}
                    onChange={() => onToggleInclude(q.id)}
                    title="Include this question in copied client email"
                    className="mt-1 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-500 cursor-pointer"
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-zinc-400">
                        Q{idx + 1}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          RISK_STYLES[q.risk] || RISK_STYLES.medium
                        }`}
                      >
                        {q.risk} risk
                      </span>
                    </div>

                    <textarea
                      value={q.question}
                      onChange={(e) => onUpdateQuestion(q.id, e.target.value)}
                      rows={2}
                      className="w-full resize-none rounded-lg border border-transparent bg-[#FCFBF8] px-2 py-1 text-xs font-medium leading-relaxed text-ink focus:border-zinc-300 focus:bg-white focus:outline-none"
                    />

                    {q.why_it_matters && (
                      <p className="text-[11px] text-zinc-500 px-1">
                        Why it matters: {q.why_it_matters}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveQuestion(q.id)}
                    title="Remove question"
                    className="no-print shrink-0 rounded-lg p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
