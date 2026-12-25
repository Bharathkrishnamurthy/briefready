import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

export default function ReplyTracker({
  nextTurnNumber,
  sampleReply,
  domainLabel,
  loading,
  error,
  replyHistory,
  activeReplyHighlight,
  onSubmitReply,
  onUndoLastTurn,
}) {
  const [open, setOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [expandedTurn, setExpandedTurn] = useState(null);
  const activeMarkRef = useRef(null);

  useEffect(() => {
    if (activeReplyHighlight?.turnNumber) {
      setExpandedTurn(activeReplyHighlight.turnNumber);
    }
  }, [activeReplyHighlight]);

  useEffect(() => {
    if (activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeReplyHighlight, expandedTurn]);

  const renderHighlightedReply = (text, turnNumber) => {
    if (
      activeReplyHighlight &&
      activeReplyHighlight.turnNumber === turnNumber &&
      activeReplyHighlight.start >= 0 &&
      activeReplyHighlight.end > activeReplyHighlight.start &&
      activeReplyHighlight.end <= text.length
    ) {
      return (
        <>
          {text.slice(0, activeReplyHighlight.start)}
          <mark
            ref={activeMarkRef}
            className="rounded bg-indigo-200/90 px-0.5 text-indigo-950 border-b-2 border-indigo-600 font-medium"
            title={activeReplyHighlight.label || 'Selected reply quote'}
          >
            {text.slice(activeReplyHighlight.start, activeReplyHighlight.end)}
          </mark>
          {text.slice(activeReplyHighlight.end)}
        </>
      );
    }
    return text;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || loading) return;
    const ok = await onSubmitReply(trimmed);
    if (ok) {
      setReplyText('');
    }
  };

  const handleLoadSample = () => {
    if (!sampleReply) return;
    setReplyText(sampleReply);
    setOpen(true);
  };

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/35 overflow-hidden no-print">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 text-left text-xs font-semibold text-indigo-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 rounded"
        >
          <MessageSquarePlus className="h-4 w-4 text-indigo-600 shrink-0" />
          <span>Multi-Turn Reply Tracker</span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-800">
            {replyHistory.length === 0 ? 'Add Turn 2 reply' : `Next: Turn ${nextTurnNumber}`}
          </span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-indigo-500" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-indigo-500" />
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {sampleReply && (
            <button
              type="button"
              onClick={handleLoadSample}
              className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-800 hover:bg-indigo-50 transition"
              title={`Load a sample ${domainLabel} client follow-up reply`}
            >
              Load Sample Reply
            </button>
          )}
          {replyHistory.length > 0 && (
            <button
              type="button"
              onClick={onUndoLastTurn}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 transition"
              title="Undo the most recent reply turn and restore prior brief state"
            >
              <RotateCcw className="h-3 w-3" />
              Undo Turn {replyHistory[0].turnNumber}
            </button>
          )}
        </div>
      </div>

      {/* Turn-by-turn resolution history badges + clickable verbatim reply text */}
      {replyHistory.length > 0 && (
        <div className="border-t border-indigo-200/60 bg-white/70 px-3.5 py-2 space-y-2">
          {replyHistory.map((h) => {
            const isExpanded = expandedTurn === h.turnNumber || activeReplyHighlight?.turnNumber === h.turnNumber;
            return (
              <div key={h.turnNumber} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedTurn((prev) => (prev === h.turnNumber ? null : h.turnNumber))}
                      className="inline-flex items-center gap-1 rounded bg-indigo-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white hover:bg-indigo-800 transition"
                      title="Show or hide verbatim client reply text"
                    >
                      Turn {h.turnNumber}
                      {isExpanded ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
                    </button>
                    <span className="font-semibold text-emerald-800">
                      {h.resolvedCount} flipped to Confirmed
                    </span>
                    {h.newScopeCount > 0 && (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        +{h.newScopeCount} new scope
                      </span>
                    )}
                    <span className="text-zinc-500 font-mono">
                      {h.quotesVerified}/{h.quotesChecked} reply quotes verified
                      {h.partialUnclearCount > 0 ? ` (${h.resolvedCount} confirmed, ${h.partialUnclearCount} kept unclear)` : ''}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                    {h.beforePct}%
                    <ArrowRight className="h-2.5 w-2.5" />
                    {h.afterPct}% clear
                  </span>
                </div>

                {isExpanded && h.replyText && (
                  <div
                    data-testid={`reply-text-turn-${h.turnNumber}`}
                    className="rounded-lg border border-indigo-200 bg-[#FCFBF8] p-2.5 text-[11px] leading-relaxed text-zinc-700 whitespace-pre-wrap"
                  >
                    <span className="block font-mono text-[9px] font-semibold uppercase tracking-wide text-indigo-700 mb-1">
                      Turn {h.turnNumber} Client Reply (Verbatim)
                      {activeReplyHighlight?.turnNumber === h.turnNumber && activeReplyHighlight?.label
                        ? ` · Highlighting: ${activeReplyHighlight.label}`
                        : ''}
                    </span>
                    {renderHighlightedReply(h.replyText, h.turnNumber)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <form onSubmit={handleSubmit} className="border-t border-indigo-200/70 bg-white p-3.5 space-y-2.5">
          <label htmlFor="client-reply-input" className="block text-[11px] font-medium text-zinc-600">
            Paste the client&rsquo;s follow-up email or chat reply. Only answers backed by verbatim quotes inside the reply flip to <strong>Confirmed</strong>.
          </label>
          <textarea
            id="client-reply-input"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && replyText.trim() && !loading) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            rows={4}
            maxLength={12000}
            placeholder="Paste client reply here... e.g., “We have 45 SKUs, use Razorpay (UPI + cards), flat ₹99 shipping, 7-day damaged returns. Launch date is 2027-02-01 with ₹65,000 fixed budget.”"
            className="w-full resize-y rounded-xl border border-indigo-200 bg-[#FCFBF8] p-2.5 text-xs leading-relaxed text-ink placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
          />

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] text-zinc-500">
              Tip: press <kbd className="rounded border border-zinc-300 bg-white px-1 py-0.5 font-mono">Ctrl/⌘+↵</kbd> to reconcile
            </span>
            <button
              type="submit"
              disabled={loading || !replyText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Verifying Turn {nextTurnNumber} reply...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Resolve Reply (Turn {nextTurnNumber})
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
