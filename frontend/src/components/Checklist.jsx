import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Plus,
  Quote,
  Trash2,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../utils/formatters.js';

export default function Checklist({
  checklist,
  onToggleDone,
  onUpdateLabel,
  onToggleStatus,
  onAddItem,
  onRemoveItem,
  onCopyChecklist,
  onCopyChecklistMarkdown,
  onSelectQuote,
}) {
  const [newLabel, setNewLabel] = useState('');
  const [copiedMode, setCopiedMode] = useState(null); // 'text' | 'md' | null

  const triggerCopy = (mode, fn) => {
    fn();
    setCopiedMode(mode);
    window.clearTimeout(window.__chkCopyTimer);
    window.__chkCopyTimer = window.setTimeout(() => setCopiedMode(null), 2000);
  };

  const doneCount = checklist.filter((c) => c.done).length;
  const confirmedCount = checklist.filter((c) => c.status === 'confirmed').length;
  const progress = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    onAddItem(newLabel.trim());
    setNewLabel('');
  };

  return (
    <div className="space-y-4">
      {/* Header strip */}
      <div className="rounded-xl border border-line bg-[#FCFBF8] px-3.5 py-2.5 space-y-2 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-zinc-600">
            <span className="font-semibold text-ink">{doneCount}/{checklist.length}</span> checked ·{' '}
            <span className="text-emerald-700 font-medium">{confirmedCount} confirmed</span> ·{' '}
            <span className="text-rose-700 font-medium">{checklist.length - confirmedCount} TBC</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onCopyChecklistMarkdown && (
              <button
                type="button"
                onClick={() => triggerCopy('md', onCopyChecklistMarkdown)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  copiedMode === 'md'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-line bg-white text-zinc-700 hover:border-zinc-400'
                }`}
              >
                {copiedMode === 'md' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy as Markdown
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => triggerCopy('text', onCopyChecklist)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition ${
                copiedMode === 'text' ? 'bg-emerald-600 hover:bg-emerald-600' : 'bg-zinc-900 hover:bg-zinc-800'
              }`}
            >
              {copiedMode === 'text' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Checklist
                </>
              )}
            </button>
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/70">
          <div
            className="h-full bg-zinc-900 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        {confirmedCount === 0 && (
          <p className="text-[11px] text-indigo-900 bg-indigo-50/70 border border-indigo-200/60 rounded-lg px-2.5 py-1">
            Items switch from <em>To be confirmed</em> to <strong>Confirmed</strong> automatically as you apply Turn 2 Reply or resolve cards.
          </p>
        )}
      </div>

      {/* Add new deliverable */}
      <form onSubmit={handleSubmit} className="flex gap-2 no-print">
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Add a deliverable or verification step..."
          className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-900/5"
        />
        <button
          type="submit"
          disabled={!newLabel.trim()}
          className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-ink hover:border-zinc-400 disabled:opacity-40 transition"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Checklist rows */}
      <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
        {checklist.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-zinc-500">
            No deliverables yet. Add one above or from the Review tab.
          </div>
        ) : (
          checklist.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border bg-white p-3 transition ${
                item.done ? 'border-zinc-200 bg-zinc-50/70' : 'border-line hover:border-zinc-300'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => onToggleDone(item.id)}
                  className="mt-1 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-500 cursor-pointer"
                />

                <div className="flex-1 min-w-0 space-y-1.5">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => onUpdateLabel(item.id, e.target.value)}
                    className={`w-full bg-transparent text-xs font-medium focus:outline-none focus:underline decoration-zinc-300 ${
                      item.done ? 'text-zinc-400 line-through' : 'text-ink'
                    }`}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(item.id)}
                      title="Click to toggle Confirmed vs To be confirmed"
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                        item.status === 'confirmed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                      }`}
                    >
                      {item.status === 'confirmed' ? (
                        <>
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Confirmed
                        </>
                      ) : (
                        <>
                          <Lock className="h-2.5 w-2.5" />
                          To be confirmed
                        </>
                      )}
                    </button>

                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>

                    {item.source_quote && item.quote_span && (
                      <button
                        type="button"
                        onClick={() => onSelectQuote(item)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-indigo-700 hover:bg-indigo-50 transition"
                        title={`Highlight quote: "${item.source_quote}"`}
                      >
                        <Quote className="h-2.5 w-2.5" />
                        Source
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  title="Remove item"
                  className="no-print shrink-0 rounded-lg p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
