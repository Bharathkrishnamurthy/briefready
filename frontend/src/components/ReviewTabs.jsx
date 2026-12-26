import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  HelpCircle,
  Info,
  Layers,
  Mail,
  Plus,
  Quote,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../utils/formatters.js';
import ReplyTracker from './ReplyTracker.jsx';

const STATUS_META = {
  confirmed: {
    label: 'Confirmed',
    icon: CheckCircle2,
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    border: 'border-emerald-200/80 hover:border-emerald-300',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
  },
  unclear: {
    label: 'Unclear',
    icon: AlertTriangle,
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    border: 'border-amber-200/90 hover:border-amber-300',
    bar: 'bg-amber-400',
    dot: 'bg-amber-500',
  },
  missing: {
    label: 'Missing',
    icon: HelpCircle,
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    border: 'border-rose-200/80 hover:border-rose-300',
    bar: 'bg-rose-400',
    dot: 'bg-rose-500',
  },
};

export default function ReviewTabs({
  requirements,
  questions,
  stats,
  activeReqId,
  onSelectQuote,
  onAddChecklistFromReq,
  onOpenQuestions,
  onQuickCopyEmail,
  onResolveRequirement,
  onUndoResolveRequirement,
  domainProfileLabel,
  sampleReply,
  replyHistory,
  activeReplyHighlight,
  replyLoading,
  replyError,
  onSubmitReply,
  onUndoLastTurn,
}) {
  const [filter, setFilter] = useState('all');
  const [resolvingId, setResolvingId] = useState(null);
  const [resolveDraft, setResolveDraft] = useState('');
  const [resolveError, setResolveError] = useState('');

  const handleOpenResolve = (item) => {
    setResolvingId(item.id);
    setResolveDraft(item.user_resolution || '');
    setResolveError('');
  };

  const handleSubmitResolve = (item) => {
    const trimmed = resolveDraft.trim();
    if (!onResolveRequirement) return;
    if (!trimmed || trimmed.length < 3 || trimmed.endsWith('?')) {
      setResolveError("Looks like a question — paste the client's confirmed answer, or use Questions tab.");
      return;
    }
    onResolveRequirement(item, trimmed);
    setResolvingId(null);
    setResolveDraft('');
    setResolveError('');
  };

  const filtered = useMemo(() => {
    if (filter === 'all') return requirements;
    return requirements.filter((r) => r.status === filter);
  }, [requirements, filter]);

  // Single source of truth: always compute header counts directly from rendered requirements array
  const confCount = requirements.filter((r) => r.status === 'confirmed').length;
  const uncCount = requirements.filter((r) => r.status === 'unclear').length;
  const missCount = requirements.filter((r) => r.status === 'missing').length;
  const rawTotal = confCount + uncCount + missCount;
  const total = Math.max(1, rawTotal);
  const confPct = rawTotal > 0 ? Math.round((confCount / total) * 100) : 0;
  const uncPct = rawTotal > 0 ? Math.round((uncCount / total) * 100) : 0;
  const missPct = rawTotal > 0 ? Math.max(0, 100 - confPct - uncPct) : 0;

  const highRiskCount = (questions || []).filter((q) => q.included && q.risk === 'high').length;
  const verdict =
    confPct >= 85 && highRiskCount === 0
      ? {
          label: 'Ready to scope & quote',
          sub: 'All major scoping pillars are backed verbatim by client wording.',
          box: 'border-emerald-200 bg-emerald-50/70 text-emerald-950',
          pill: 'bg-emerald-600 text-white',
          icon: ShieldCheck,
          iconColor: 'text-emerald-600',
          showCopyCta: false,
        }
      : confPct >= 50 && highRiskCount < 2
        ? {
            label: 'Almost ready — confirm gaps first',
            sub: `${uncCount + missCount} item(s) still need clarification${highRiskCount > 0 ? ` (${highRiskCount} high-risk)` : ''} before locking an estimate.`,
            box: 'border-amber-200 bg-amber-50/70 text-amber-950',
            pill: 'bg-amber-600 text-white',
            icon: AlertTriangle,
            iconColor: 'text-amber-600',
            showCopyCta: true,
          }
        : {
            label: 'Not ready to quote',
            sub:
              confPct === 0
                ? `0% clear is expected on a vague first message — paste a client reply in Turn 2 to raise it (${highRiskCount > 0 ? `${highRiskCount} high-risk question(s) open` : `${uncCount + missCount} open gap(s)`}).`
                : `${highRiskCount > 0 ? `${highRiskCount} high-risk question(s)` : `${uncCount + missCount} open gap(s)`} must be clarified before estimating or starting work.`,
            box: 'border-rose-200 bg-rose-50/70 text-rose-950',
            pill: 'bg-rose-600 text-white',
            icon: ShieldAlert,
            iconColor: 'text-rose-600',
            showCopyCta: true,
          };
  const VerdictIcon = verdict.icon;

  return (
    <div className="space-y-4">
      {/* Deterministic Safe-to-Quote Verdict Banner */}
      <div className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 ${verdict.box}`}>
        <div className="flex items-start gap-2.5 min-w-0">
          <VerdictIcon className={`h-4 w-4 shrink-0 mt-0.5 ${verdict.iconColor}`} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">{verdict.label}</span>
              <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${verdict.pill}`}>
                {confPct}% clear
              </span>
            </div>
            <p className="text-[11px] opacity-85 leading-snug">{verdict.sub}</p>
          </div>
        </div>

        {verdict.showCopyCta && (
          <div className="flex items-center gap-1.5 shrink-0 no-print">
            {onOpenQuestions && (
              <button
                type="button"
                onClick={onOpenQuestions}
                className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-zinc-800 hover:bg-white transition"
              >
                <Mail className="h-3 w-3" />
                {questions ? `${questions.filter((q) => q.included).length} open questions` : 'Open Questions'}
              </button>
            )}
            {onQuickCopyEmail && (
              <button
                type="button"
                onClick={onQuickCopyEmail}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800 transition"
              >
                <Copy className="h-3 w-3" />
                Copy Email
              </button>
            )}
          </div>
        )}
      </div>

      {/* Multi-Turn Client Reply Tracker (Improvement 1) */}
      {onSubmitReply && (
        <ReplyTracker
          nextTurnNumber={(replyHistory?.length || 0) + 2}
          sampleReply={sampleReply}
          domainLabel={domainProfileLabel || 'General Website'}
          loading={replyLoading}
          error={replyError}
          replyHistory={replyHistory || []}
          activeReplyHighlight={activeReplyHighlight}
          onSubmitReply={onSubmitReply}
          onUndoLastTurn={onUndoLastTurn}
        />
      )}

      {/* Three-state summary strip */}
      <div className="rounded-xl border border-line bg-[#FCFBF8] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {confCount} Confirmed
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-800">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              {uncCount} Unclear
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-rose-800">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              {missCount} Missing
            </span>
          </div>

          <div className="relative group inline-flex items-center">
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-600 font-mono hover:bg-zinc-200/60 focus:outline-none focus:ring-2 focus:ring-zinc-400/40 transition"
              aria-label={`Scope readiness formula: ${confCount} divided by (${confCount} plus ${uncCount} plus ${missCount}) equals ${confPct}%`}
            >
              <span>{confPct}% clear scope</span>
              <span className="text-[10px] text-zinc-400">({confCount} of {rawTotal} review items)</span>
              <Info className="h-3 w-3 text-zinc-400 group-hover:text-zinc-700" />
            </button>

            {/* Deterministic Formula Tooltip */}
            <div className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 z-30 w-64 rounded-xl border border-zinc-200 bg-white p-3 text-left shadow-elevated">
              <p className="text-[11px] font-semibold text-ink">How clear scope % is calculated</p>
              <p className="mt-1 font-mono text-[10px] text-zinc-600 bg-[#FAF9F6] border border-line rounded-md px-2 py-1">
                Confirmed ÷ (Confirmed + Unclear + Missing)
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-emerald-800 font-medium">
                {confCount} ÷ ({confCount} + {uncCount} + {missCount}) = {rawTotal > 0 ? `${confCount} ÷ ${rawTotal} = ${confPct}%` : '0%'}
              </p>
              <p className="mt-1 text-[10px] leading-snug text-zinc-500">
                Deterministic math computed solely from quote-verified counts — never an AI-guessed score.
              </p>
            </div>
          </div>
        </div>

        <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-200/70">
          <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${confPct}%` }} />
          <div className="bg-amber-400 transition-all duration-500" style={{ width: `${uncPct}%` }} />
          <div className="bg-rose-400 transition-all duration-500" style={{ width: `${missPct}%` }} />
        </div>
      </div>

      {/* Filter pills — derived from same rendered requirements array */}
      <div className="flex flex-wrap items-center gap-1.5 no-print">
        {[
          { key: 'all', label: `All (${rawTotal})` },
          { key: 'confirmed', label: `Confirmed (${confCount})` },
          { key: 'unclear', label: `Unclear (${uncCount})` },
          { key: 'missing', label: `Missing (${missCount})` },
        ].map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => setFilter(pill.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
              filter === pill.key
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-line bg-white text-zinc-600 hover:border-zinc-400 hover:text-ink'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Cards */}
      <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-zinc-500">
            No items in this category.
          </div>
        ) : (
          filtered.map((item) => {
            const meta = STATUS_META[item.status] || STATUS_META.missing;
            const Icon = meta.icon;
            const isSelected = activeReqId === item.id;

            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-white p-3.5 transition ${
                  isSelected
                    ? 'border-indigo-400 ring-2 ring-indigo-500/15 shadow-sm'
                    : meta.border
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                    >
                      <Icon className="h-3 w-3" />
                      {meta.label}
                    </span>
                    {item.status === 'confirmed' && item.vague_terms && item.vague_terms.length > 0 && (
                      <span
                        title="Core deliverable/action is verified verbatim, but an embedded phrase still needs client clarification."
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                      >
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Needs clarification
                      </span>
                    )}
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-600">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    {item.domain_badge && (
                      <span
                        title={`Missing check added by the selected ${item.domain_badge.replace(/ Check$/, '')} profile`}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800"
                      >
                        <Layers className="h-2.5 w-2.5" />
                        Checked against {item.domain_badge.replace(/ Check$/, '')} profile
                      </span>
                    )}
                    {item.resolved_in_turn && (
                      <span
                        title={`Verified verbatim in client follow-up Turn ${item.resolved_in_turn}`}
                        className="inline-flex items-center gap-1 rounded-full border border-indigo-300 bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-900"
                      >
                        Turn {item.resolved_in_turn} Reply
                      </span>
                    )}
                    {item.original_status && (
                      <span
                        title={item.verification_note || 'Downgraded by deterministic quote guardrail'}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800"
                      >
                        <ShieldAlert className="h-3 w-3" />
                        Guardrail: {item.original_status} → {item.verified_status || item.status}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 no-print">
                    {item.user_resolved && onUndoResolveRequirement && (
                      <button
                        type="button"
                        onClick={() => onUndoResolveRequirement(item.id)}
                        title="Undo manual resolution and restore original status"
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-600 hover:border-zinc-400 hover:text-ink transition"
                      >
                        Undo
                      </button>
                    )}

                    {item.status !== 'confirmed' && !item.user_resolved && item.id !== 'req-guardrail-test' && onResolveRequirement && (
                      <button
                        type="button"
                        onClick={() => handleOpenResolve(item)}
                        title="Record client's confirmed answer live — updates Draft Brief and clear scope %"
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Resolve
                      </button>
                    )}

                    {item.status !== 'missing' && (
                      <button
                        type="button"
                        onClick={() => onAddChecklistFromReq(item)}
                        title="Add to deliverables checklist"
                        className="inline-flex items-center gap-1 rounded-md border border-line bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-medium text-zinc-600 hover:border-zinc-400 hover:text-ink transition"
                      >
                        <Plus className="h-3 w-3" />
                        Checklist
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-ink leading-snug">{item.title}</h3>
                {item.detail && <p className="mt-1 text-xs leading-relaxed text-zinc-600">{item.detail}</p>}

                {/* Inline Resolve form for live client call capture */}
                {resolvingId === item.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSubmitResolve(item);
                    }}
                    className="mt-2.5 flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 no-print"
                  >
                    <label htmlFor={`resolve-${item.id}`} className="text-[10px] font-semibold text-emerald-900">
                      Record client&rsquo;s confirmed answer (syncs to Draft Brief &amp; updates scope %):
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id={`resolve-${item.id}`}
                        type="text"
                        autoFocus
                        value={resolveDraft}
                        onChange={(e) => {
                          setResolveDraft(e.target.value);
                          if (resolveError) setResolveError('');
                        }}
                        placeholder="e.g., 5 pages: Home, About, Pricing, Blog, Contact"
                        className="flex-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-ink focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 transition"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResolvingId(null);
                          setResolveError('');
                        }}
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition"
                      >
                        Cancel
                      </button>
                    </div>
                    {resolveError && (
                      <p role="alert" className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
                        {resolveError}
                      </p>
                    )}
                  </form>
                )}

                {/* User-resolved answer display */}
                {item.user_resolved && item.user_resolution && (
                  <div className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-2 text-xs text-emerald-950">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 mb-0.5">
                      <CheckCircle2 className="h-3 w-3" />
                      Confirmed during review (synced to Draft Brief)
                    </span>
                    <p className="font-medium leading-snug">{item.user_resolution}</p>
                  </div>
                )}

                {/* Quote chip (Turn 1 locates in Client Request; Turn 2+ locates & highlights inside Reply Tracker) */}
                {item.source_quote && item.resolved_in_turn ? (
                  <button
                    type="button"
                    onClick={() => onSelectQuote(item)}
                    className="mt-2.5 flex w-full items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/40 px-2.5 py-2 text-left hover:border-indigo-400 hover:bg-indigo-50/80 transition group"
                    title={`Click to highlight this exact quote inside the Turn ${item.resolved_in_turn} client reply`}
                  >
                    <Quote className="h-3.5 w-3.5 shrink-0 mt-0.5 text-indigo-500 group-hover:text-indigo-700" />
                    <div className="min-w-0 flex-1">
                      <span className="block font-mono text-[11px] leading-snug text-indigo-950 break-words">
                        &ldquo;{item.source_quote}&rdquo;
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        Verified verbatim in Turn {item.resolved_in_turn} reply · click to locate
                      </span>
                    </div>
                  </button>
                ) : item.source_quote && item.quote_span ? (
                  <button
                    type="button"
                    onClick={() => onSelectQuote(item)}
                    className="mt-2.5 flex w-full items-start gap-2 rounded-lg border border-zinc-200/80 bg-[#FAF9F6] px-2.5 py-2 text-left hover:border-indigo-300 hover:bg-indigo-50/40 transition group"
                    title="Click to highlight this exact quote in the Client Request pane"
                  >
                    <Quote className="h-3.5 w-3.5 shrink-0 mt-0.5 text-zinc-400 group-hover:text-indigo-600" />
                    <div className="min-w-0 flex-1">
                      <span className="block font-mono text-[11px] leading-snug text-zinc-700 break-words">
                        &ldquo;{item.source_quote}&rdquo;
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        Verified verbatim · click to locate
                      </span>
                    </div>
                  </button>
                ) : !item.reply_quote ? (
                  <div className="mt-2 rounded-lg border border-dashed border-rose-200 bg-rose-50/40 px-2.5 py-1.5 text-[11px] text-rose-700">
                    {item.verification_note || 'No verbatim source quote — marked To be confirmed.'}
                  </div>
                ) : null}

                {/* Partial-coverage Turn 2+ reply quote chip (for items held Unclear) */}
                {item.reply_quote && item.reply_turn && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectQuote(item, {
                        turnNumber: item.reply_turn,
                        quote_span: item.reply_quote_span,
                      })
                    }
                    className="mt-2 flex w-full items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50/50 px-2.5 py-2 text-left hover:border-amber-400 hover:bg-amber-50 transition"
                    title={`Click to highlight this Turn ${item.reply_turn} partial reply quote`}
                  >
                    <Quote className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <span className="block font-mono text-[11px] leading-snug text-amber-950 break-words">
                        &ldquo;{item.reply_quote}&rdquo;
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-800">
                        <AlertTriangle className="h-3 w-3" />
                        Turn {item.reply_turn} partial quote (kept Unclear) · click to locate
                      </span>
                    </div>
                  </button>
                )}

                {/* Vague terms pills */}
                {item.vague_terms && item.vague_terms.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-medium text-amber-700 mr-0.5">Ambiguous:</span>
                    {item.vague_terms.map((vt) => (
                      <span
                        key={vt}
                        className="rounded border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] text-amber-900"
                      >
                        {vt}
                      </span>
                    ))}
                    {item.status === 'confirmed' && onOpenQuestions && (() => {
                      const linkedIdx = (questions || []).findIndex((q) => q.related_item_id === item.id);
                      const linkLabel = linkedIdx >= 0 ? `→ Q${linkedIdx + 1} in Questions` : '→ Follow-up in Questions';
                      return (
                        <button
                          type="button"
                          onClick={onOpenQuestions}
                          className="ml-1 inline-flex items-center gap-0.5 text-[10px] font-medium text-indigo-700 hover:underline no-print"
                          title="Open the linked clarification question in the Questions tab"
                        >
                          {linkLabel}
                        </button>
                      );
                    })()}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
