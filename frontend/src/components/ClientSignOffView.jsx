import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  Link2,
  Lock,
  Printer,
  ShieldCheck,
  X,
  ArrowLeft,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../utils/formatters.js';
import { exportSnapshotToDocx } from '../utils/exportDocx.js';

const RISK_BADGE = {
  high: 'border-rose-200 bg-rose-50 text-rose-800',
  medium: 'border-amber-200 bg-amber-50 text-amber-800',
  low: 'border-zinc-200 bg-zinc-100 text-zinc-700',
};

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function ClientSignOffView({
  snapshot,
  isStandalone = false,
  onCopyShareLink,
  onClose,
  onOpenApp,
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [linkWarning, setLinkWarning] = useState('');

  const stats = snapshot?.st || { c: 0, u: 0, m: 0, qv: 0, qc: 0 };
  const total = Math.max(1, stats.c + stats.u + stats.m);
  const clearPct = Math.round((stats.c / total) * 100);

  const confirmedReqs = (snapshot?.req || []).filter((r) => r.status === 'confirmed');
  const openReqs = (snapshot?.req || []).filter((r) => r.status !== 'confirmed');

  const handleCopy = async () => {
    if (!onCopyShareLink) return;
    const url = await onCopyShareLink();
    if (typeof url === 'string' && url.length > 6000) {
      setLinkWarning(`Long snapshot (${url.length.toLocaleString()} chars) — use Export PDF or .docx for older browsers/email clients.`);
    } else {
      setLinkWarning('');
    }
    setCopiedLink(true);
    window.clearTimeout(window.__shareCopyTimer);
    window.__shareCopyTimer = window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleExportDocx = async () => {
    setExportingDocx(true);
    try {
      await exportSnapshotToDocx(snapshot);
    } finally {
      setExportingDocx(false);
    }
  };

  return (
    <div
      className={
        isStandalone
          ? 'min-h-screen bg-[#F6F6F3] py-6 px-4 sm:px-6 print:bg-white print:p-0'
          : 'fixed inset-0 z-50 overflow-y-auto bg-zinc-900/40 backdrop-blur-[2px] py-6 px-4 sm:px-6 print:static print:bg-white print:p-0'
      }
    >
      {/* Top Action Bar (hidden when printing PDF) */}
      <div className="mx-auto max-w-4xl mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white px-4 py-3 shadow-sm no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          {isStandalone ? (
            <button
              type="button"
              onClick={onOpenApp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Open BriefReady
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Client-Safe Preview
            </span>
          )}
          <span className="text-xs text-zinc-500 truncate hidden sm:inline">
            {isStandalone
              ? 'Read-only shared snapshot · Zero login required'
              : 'Internal notes, engine toggles & debug strips removed'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onCopyShareLink && (
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                copiedLink
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-line bg-white text-ink hover:border-zinc-400'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Share Link Copied!
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  Copy Share Link
                </>
              )}
            </button>
          )}
          <button
            type="button"
            disabled={exportingDocx}
            onClick={handleExportDocx}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:border-zinc-400 disabled:opacity-50 transition"
          >
            <FileDown className="h-3.5 w-3.5" />
            {exportingDocx ? 'Generating...' : 'Word (.docx)'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 transition"
          >
            <Printer className="h-3.5 w-3.5" />
            Export Formatted PDF
          </button>
          {!isStandalone && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Client Sign-Off Preview"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink transition"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      {linkWarning && (
        <div className="mx-auto max-w-4xl mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] text-amber-900 no-print">
          {linkWarning}
        </div>
      )}

      {/* Printable A4 Executive Brief Sheet */}
      <article className="signoff-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 sm:p-10 shadow-elevated print:shadow-none print:border-0 print:rounded-none print:p-0 space-y-7">
        {/* Document Header */}
        <header className="border-b-2 border-zinc-900 pb-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white">
                <ClipboardCheck className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                BriefReady · Client Scope Sign-Off Brief
              </span>
            </div>
            <span className="rounded-full border border-zinc-300 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
              {snapshot.p}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
            {snapshot.t}
          </h1>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-line bg-[#FAF9F6] p-3 text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-wide text-zinc-500">Date</span>
              <span className="font-semibold text-ink">{formatDate(snapshot.ca)}</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wide text-zinc-500">Scope Clarity</span>
              <span className="font-semibold font-mono text-ink">{clearPct}% ({stats.c}/{stats.c + stats.u + stats.m})</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wide text-zinc-500">Verified Quotes</span>
              <span className="font-semibold font-mono text-emerald-700">{stats.qv}/{stats.qc} verbatim</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wide text-zinc-500">Open TBC Items</span>
              <span className="font-semibold font-mono text-rose-700">{stats.u + stats.m} pending</span>
            </div>
          </div>

          {snapshot.th && snapshot.th.length > 0 && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              {snapshot.th.map((h) => (
                <span
                  key={h.turn}
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-indigo-800"
                >
                  Turn {h.turn} resolved {h.resolved} item(s) · {h.beforePct}% → {h.afterPct}% clear
                </span>
              ))}
            </div>
          )}
        </header>

        {/* 1. Confirmed Requirements (Quote-Verified) */}
        <section className="space-y-3 print-section">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900 border-b border-line pb-1.5">
            1. Confirmed Scope &amp; Source Evidence ({confirmedReqs.length})
          </h2>
          {confirmedReqs.length === 0 ? (
            <p className="text-xs italic text-zinc-500">
              No requirements are fully confirmed yet. Please review the open questions below before kickoff.
            </p>
          ) : (
            <div className="space-y-2.5">
              {confirmedReqs.map((r, i) => (
                <div
                  key={`${r.title}-${i}`}
                  className="rounded-xl border border-emerald-200/80 bg-emerald-50/25 p-3 print-card"
                >
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Confirmed
                    </span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-600">
                      {CATEGORY_LABELS[r.cat] || r.cat}
                    </span>
                    {r.turn && (
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-800">
                        Turn {r.turn} Reply
                      </span>
                    )}
                    {r.user && !r.turn && (
                      <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                        Confirmed in Call
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-ink">{r.title}</p>
                  {r.quote && (
                    <p className="mt-1 font-mono text-[11px] text-zinc-600 border-l-2 border-emerald-400 pl-2">
                      &ldquo;{r.quote}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Draft Brief Summary */}
        <section className="space-y-3 print-section">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900 border-b border-line pb-1.5">
            2. Project Brief Summary
          </h2>
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-xs border-collapse">
              <tbody>
                {(snapshot.bf || []).map((f, i) => {
                  const isTbc = !f.ok && (f.value || '').trim().toLowerCase() === 'to be confirmed';
                  return (
                    <tr key={i} className="border-b border-line last:border-b-0 print-card">
                      <td className="w-1/3 bg-[#FAF9F6] px-3 py-2.5 font-semibold text-zinc-800 align-top">
                        {f.label}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-700 align-top">
                        {isTbc ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            <Lock className="h-2.5 w-2.5" />
                            To be confirmed
                          </span>
                        ) : (
                          <span>{f.value}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Deliverables Checklist */}
        <section className="space-y-3 print-section">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900 border-b border-line pb-1.5">
            3. Agreed Deliverables Checklist
          </h2>
          <div className="space-y-1.5">
            {(snapshot.chk || []).map((c, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-xs print-card"
              >
                <span className="text-zinc-800">
                  <span className="font-mono mr-2 text-zinc-400">{c.done ? '[x]' : '[ ]'}</span>
                  {c.label}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    c.status === 'confirmed'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {c.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Open Questions Awaiting Confirmation */}
        {((snapshot.qs || []).length > 0 || openReqs.length > 0) && (
          <section className="space-y-3 print-section">
            <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900 border-b border-line pb-1.5">
              4. Open Questions Awaiting Client Confirmation ({(snapshot.qs || []).length})
            </h2>
            <ol className="space-y-2 list-decimal list-inside">
              {(snapshot.qs || []).map((q, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-line bg-[#FCFBF8] px-3 py-2 text-xs text-zinc-800 print-card"
                >
                  <span
                    className={`mr-1.5 inline-block rounded-full border px-1.5 py-0 text-[9px] font-bold uppercase ${
                      RISK_BADGE[q.risk] || RISK_BADGE.medium
                    }`}
                  >
                    {q.risk}
                  </span>
                  <span className="font-medium">{q.question}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* 5. Original Client Request (Verbatim) */}
        <section className="space-y-2 print-section">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900 border-b border-line pb-1.5">
            5. Source Messages (Verbatim Record)
          </h2>
          <div className="rounded-xl border border-line bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-zinc-700 whitespace-pre-wrap print-card">
            {snapshot.src}
          </div>
          {(snapshot.th || []).map((h) => (
            <div
              key={h.turn}
              className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-3.5 text-xs leading-relaxed text-zinc-700 whitespace-pre-wrap print-card"
            >
              <span className="block font-mono text-[10px] font-semibold uppercase text-indigo-800 mb-1">
                Turn {h.turn} Client Reply (Verbatim)
              </span>
              {h.text}
            </div>
          ))}
        </section>

        {/* 6. Sign-Off / Approval Block */}
        <section className="print-section pt-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900 border-b border-line pb-1.5 mb-3">
            6. Pre-Kickoff Approval &amp; Sign-Off
          </h2>
          <p className="text-[11px] text-zinc-600 mb-4">
            By approving below, both parties confirm the <strong>Confirmed</strong> items and deliverables listed above. Any item marked <strong>To be confirmed</strong> remains out of scope until clarified in writing.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3 rounded-xl border border-line p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Client Approval</p>
              <div className="border-b border-zinc-400 pt-5 text-[11px] text-zinc-400">Name &amp; Title</div>
              <div className="border-b border-zinc-400 pt-5 text-[11px] text-zinc-400">Signature &amp; Date</div>
            </div>
            <div className="space-y-3 rounded-xl border border-line p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Delivery Team Confirmation</p>
              <div className="border-b border-zinc-400 pt-5 text-[11px] text-zinc-400">Name &amp; Title</div>
              <div className="border-b border-zinc-400 pt-5 text-[11px] text-zinc-400">Signature &amp; Date</div>
            </div>
          </div>
        </section>

        <footer className="border-t border-line pt-3 flex flex-wrap justify-between gap-2 text-[10px] text-zinc-400">
          <span>Prepared with BriefReady · Quote-Grounded Brief Review (Stateless Read-Only Snapshot)</span>
          <span>All confirmed items backed by verbatim client quotes</span>
        </footer>
      </article>
    </div>
  );
}
