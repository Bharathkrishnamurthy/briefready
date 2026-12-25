import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  Printer,
  RotateCcw,
} from 'lucide-react';

export default function EditableBrief({
  briefFields,
  onUpdateField,
  onResetFieldTbc,
  onCopyBrief,
  onCopyBriefPlainText,
  onDownloadBrief,
  onPrintBrief,
}) {
  const [copiedMode, setCopiedMode] = useState(null); // 'md' | 'txt' | null
  const confirmedCount = briefFields.filter((f) => f.is_confirmed).length;
  const tbcCount = briefFields.length - confirmedCount;

  const triggerCopy = (mode, fn) => {
    fn();
    setCopiedMode(mode);
    window.clearTimeout(window.__briefCopyTimer);
    window.__briefCopyTimer = window.setTimeout(() => setCopiedMode(null), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#FCFBF8] px-3.5 py-2.5 no-print">
        <div className="text-xs text-zinc-600">
          <span className="font-semibold text-emerald-800">{confirmedCount} confirmed</span>
          <span className="mx-1.5 text-zinc-300">·</span>
          <span className="font-semibold text-rose-700">{tbcCount} To be confirmed</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onCopyBriefPlainText && (
            <button
              type="button"
              onClick={() => triggerCopy('txt', onCopyBriefPlainText)}
              aria-label="Copy draft brief as plain text"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition ${
                copiedMode === 'txt'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-line bg-white text-zinc-700 hover:border-zinc-400'
              }`}
            >
              {copiedMode === 'txt' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Plain Text
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => triggerCopy('md', onCopyBrief)}
            aria-label="Copy draft brief as Markdown"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition ${
              copiedMode === 'md' ? 'bg-emerald-600 hover:bg-emerald-600' : 'bg-zinc-900 hover:bg-zinc-800'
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
          <button
            type="button"
            onClick={onDownloadBrief}
            aria-label="Download draft brief as Markdown file"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition"
          >
            <Download className="h-3.5 w-3.5" />
            .md
          </button>
          <button
            type="button"
            onClick={onPrintBrief}
            aria-label="Download or print draft brief as PDF"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>
      {confirmedCount === 0 && (
        <p className="rounded-lg border border-indigo-200/70 bg-indigo-50/50 px-3 py-1.5 text-[11px] text-indigo-900 no-print">
          <strong>Draft Brief fills automatically</strong> as items are confirmed (via Turn 2 Reply or inline Resolve), keeping unverified fields locked to <em>To be confirmed</em>.
        </p>
      )}
      <p className="text-[10px] text-zinc-500 px-1">
        <strong>Timeline rule:</strong> Only exact calendar dates (e.g., <span className="font-mono">2027-02-01</span>) mark Timeline as Confirmed. Quarter windows (<span className="font-mono">Q1 2027</span>), &ldquo;quickly&rdquo;, &ldquo;ASAP&rdquo;, and seasonal targets stay <em>Unclear / To be confirmed</em> until a firm date is given.
      </p>
      </div>

      {/* Inline editable brief fields */}
      <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
        {briefFields.map((field) => {
          const isTbc = !field.is_confirmed && field.value.trim().toLowerCase() === 'to be confirmed';
          return (
            <div
              key={field.key}
              className={`rounded-xl border p-3 transition print-card ${
                isTbc
                  ? 'border-rose-200/80 bg-rose-50/25'
                  : field.is_confirmed
                    ? 'border-emerald-200/80 bg-white'
                    : 'border-indigo-200/80 bg-indigo-50/20'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor={`brief-field-${field.key}`}
                  className="text-xs font-semibold text-ink"
                >
                  {field.label}
                </label>

                <div className="flex items-center gap-1.5">
                  {isTbc ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                      <Lock className="h-2.5 w-2.5" />
                      To be confirmed
                    </span>
                  ) : field.is_confirmed ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Quote-backed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      Edited by you
                    </span>
                  )}

                  {!isTbc && (
                    <button
                      type="button"
                      onClick={() => onResetFieldTbc(field.key)}
                      title="Reset field back to To be confirmed"
                      className="no-print rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id={`brief-field-${field.key}`}
                value={field.value}
                onChange={(e) => onUpdateField(field.key, e.target.value)}
                rows={field.value.length > 100 ? 3 : 2}
                className={`w-full resize-y rounded-lg border px-2.5 py-1.5 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-zinc-900/10 transition ${
                  isTbc
                    ? 'border-rose-200 bg-white text-rose-800 italic'
                    : 'border-line bg-[#FCFBF8] text-zinc-800 focus:bg-white focus:border-zinc-400'
                }`}
              />

              {field.source_quote && (
                <p className="mt-1.5 font-mono text-[10px] text-zinc-500 truncate" title={field.source_quote}>
                  Source: &ldquo;{field.source_quote}&rdquo;
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
