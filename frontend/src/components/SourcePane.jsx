import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Layers,
  Settings2,
  X,
} from 'lucide-react';
import { detectDomainProfile } from '../utils/detectDomainProfile.js';

function buildSegments(text, activeHighlight, requirements, vagueTerms) {
  if (!text) return [];

  // Collect priority markers; activeHighlight always wins visual prominence
  const events = [];

  if (activeHighlight && activeHighlight.start >= 0 && activeHighlight.end <= text.length && activeHighlight.end > activeHighlight.start) {
    events.push({
      start: activeHighlight.start,
      end: activeHighlight.end,
      kind: 'active',
      label: activeHighlight.label || 'Selected quote',
      tooltip: activeHighlight.tooltip || 'Selected requirement quote',
      priority: 3,
    });
  }

  for (const vt of vagueTerms || []) {
    if (vt.span && vt.span.end > vt.span.start && vt.span.end <= text.length) {
      events.push({
        start: vt.span.start,
        end: vt.span.end,
        kind: 'vague',
        label: vt.term,
        tooltip: `${vt.reason} — Ask: ${vt.suggested_clarification}`,
        priority: 2,
        id: vt.id,
      });
    }
  }

  for (const req of requirements || []) {
    if (
      !req.resolved_in_turn &&
      req.status === 'confirmed' &&
      req.quote_verified &&
      req.quote_span &&
      req.quote_span.end > req.quote_span.start &&
      req.quote_span.end <= text.length
    ) {
      events.push({
        start: req.quote_span.start,
        end: req.quote_span.end,
        kind: 'confirmed',
        label: req.title,
        tooltip: `Confirmed: ${req.title}`,
        priority: 1,
        id: req.id,
      });
    }
  }

  // Sweep line across exact character offsets so nested/overlapping marks never corrupt text
  const points = new Set([0, text.length]);
  for (const ev of events) {
    points.add(ev.start);
    points.add(ev.end);
  }
  const sortedPoints = Array.from(points).sort((a, b) => a - b);

  const segments = [];
  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const segStart = sortedPoints[i];
    const segEnd = sortedPoints[i + 1];
    if (segStart >= segEnd) continue;

    const covering = events.filter((e) => e.start <= segStart && e.end >= segEnd);
    const hasActive = covering.some((e) => e.kind === 'active');
    const hasVague = covering.find((e) => e.kind === 'vague');
    const hasConfirmed = covering.find((e) => e.kind === 'confirmed');

    let kind = 'plain';
    let tooltip = '';
    let isFirstOfActive = false;
    let isLastOfActive = false;

    if (hasActive) {
      kind = 'active';
      const activeEv = covering.find((e) => e.kind === 'active');
      tooltip = hasVague ? `${activeEv.tooltip} | Vague: ${hasVague.tooltip}` : activeEv.tooltip;
      isFirstOfActive = activeEv.start === segStart;
      isLastOfActive = activeEv.end === segEnd;
    } else if (hasVague) {
      kind = 'vague';
      tooltip = hasVague.tooltip;
    } else if (hasConfirmed) {
      kind = 'confirmed';
      tooltip = hasConfirmed.tooltip;
    }

    segments.push({
      key: `${segStart}-${segEnd}`,
      text: text.slice(segStart, segEnd),
      kind,
      tooltip,
      isFirstOfActive,
      isLastOfActive,
      vagueId: hasVague?.id || null,
      reqId: hasConfirmed?.id || null,
    });
  }
  return segments;
}

export default function SourcePane({
  inputText,
  onInputChange,
  samples,
  onPickSample,
  profiles,
  domainProfile,
  onDomainProfileChange,
  onSwitchProfileAndAnalyze,
  onAnalyze,
  loading,
  isSlowAnalyze,
  error,
  analysis,
  activeHighlight,
  onSelectVagueTerm,
  onAskVagueTerm,
  onSelectRequirementId,
  simulateHallucination,
  onToggleSimulateHallucination,
  onRunGuardrailDemo,
  extractionMode,
  onExtractionModeChange,
  llmInfo,
  viewMode,
  onViewModeChange,
}) {
  const activeRef = useRef(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [engineSettingsOpen, setEngineSettingsOpen] = useState(false);
  const [selectedVagueId, setSelectedVagueId] = useState(null);
  const [dismissedHintKey, setDismissedHintKey] = useState('');

  const suggestedProfile = useMemo(() => {
    const hit = detectDomainProfile(inputText);
    if (!hit || hit.id === domainProfile) return null;
    const key = `${hit.id}:${domainProfile}:${inputText.trim().slice(0, 40)}`;
    if (dismissedHintKey === key) return null;
    return { ...hit, key };
  }, [inputText, domainProfile, dismissedHintKey]);

  const hasAnalysisForCurrentText = Boolean(analysis && analysis.original_text.trim() === inputText.trim());
  const showingAnnotated = viewMode === 'annotated' && hasAnalysisForCurrentText;

  // Single unified engine badge derived strictly from the actual response when present
  const engineBadge = useMemo(() => {
    if (hasAnalysisForCurrentText && analysis?.engine) {
      if (analysis.engine.startsWith('llm:')) {
        const provider = analysis.engine.split(':')[1]?.split('/')[0] || 'llm';
        return {
          label: `${provider} live`,
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
          title: `Last run used live ${analysis.engine} with deterministic quote verification.`,
        };
      }
      if (analysis.engine === 'deterministic-fallback') {
        return {
          label: 'fallback · local',
          cls: 'border-amber-300 bg-amber-50 text-amber-900',
          title: analysis.llm_fallback_reason || 'Fell back to local deterministic rules.',
        };
      }
      return {
        label: 'local rules',
        cls: 'border-zinc-300 bg-zinc-100 text-zinc-700',
        title: 'Last run used deterministic local rules (no external LLM call).',
      };
    }
    if (extractionMode === 'deterministic') {
      return {
        label: 'local rules',
        cls: 'border-zinc-300 bg-zinc-100 text-zinc-700',
        title: 'Local deterministic mode selected.',
      };
    }
    if (llmInfo?.configured) {
      return {
        label: `${llmInfo.provider} ready`,
        cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        title: `Connected to ${llmInfo.provider} (${llmInfo.model}); falls back to local rules on timeout or 429/503.`,
      };
    }
    return {
      label: 'local rules',
      cls: 'border-amber-200 bg-amber-50 text-amber-800',
      title: 'No LLM_API_KEY configured on backend; local deterministic fallback is active.',
    };
  }, [hasAnalysisForCurrentText, analysis, extractionMode, llmInfo]);

  const selectedVague = useMemo(
    () => (analysis?.vague_terms || []).find((v) => v.id === selectedVagueId) || null,
    [analysis, selectedVagueId],
  );

  useEffect(() => {
    setSelectedVagueId(null);
  }, [analysis?.request_id]);

  const segments = useMemo(() => {
    if (!showingAnnotated) return [];
    return buildSegments(
      analysis.original_text,
      activeHighlight,
      analysis.requirements,
      analysis.vague_terms,
    );
  }, [showingAnnotated, analysis, activeHighlight]);

  useEffect(() => {
    if (showingAnnotated && activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlight, showingAnnotated]);

  const downgradedItems = useMemo(
    () => (analysis?.requirements || []).filter((r) => r.original_status !== null),
    [analysis],
  );

  // Auto-open the Verification Audit Strip whenever the guardrail catches/downgrades a claim
  useEffect(() => {
    if (downgradedItems.length > 0) {
      setAuditOpen(true);
    }
  }, [analysis?.request_id, downgradedItems.length]);

  const stats = analysis?.verification_stats;

  return (
    <section className="flex flex-col rounded-2xl border border-line bg-white shadow-card overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 bg-[#FCFCFA]">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-zinc-900 text-white text-xs font-semibold">
            1
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink leading-tight">Client Request</h2>
            <p className="text-[11px] text-zinc-500">Original wording stays visible &amp; untouched</p>
          </div>
        </div>

        {hasAnalysisForCurrentText && (
          <div className="inline-flex rounded-lg border border-line bg-zinc-100/80 p-0.5 text-xs no-print">
            <button
              type="button"
              onClick={() => onViewModeChange('annotated')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                showingAnnotated ? 'bg-white text-ink shadow-sm' : 'text-zinc-600 hover:text-ink'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Quoted
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('edit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                !showingAnnotated ? 'bg-white text-ink shadow-sm' : 'text-zinc-600 hover:text-ink'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
          </div>
        )}
      </div>

      {/* Domain Profile Selector */}
      {profiles && profiles.length > 0 && (
        <div className="border-b border-line/70 px-4 py-2 bg-[#FAF9F6] no-print">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 shrink-0 mr-0.5">
              <Layers className="h-3 w-3 text-zinc-500" />
              Profile:
            </span>
            {profiles.map((p) => {
              const active = domainProfile === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onDomainProfileChange(p.id)}
                  title={`${p.description} (${p.check_count} domain checks)`}
                  aria-pressed={active}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition ${
                    active
                      ? 'border-indigo-700 bg-indigo-700 text-white shadow-sm'
                      : 'border-line bg-white text-zinc-700 hover:border-indigo-400 hover:text-indigo-800'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          {hasAnalysisForCurrentText && analysis.domain_profile && analysis.domain_profile !== domainProfile ? (
            <p className="mt-1.5 text-[10px] font-medium text-indigo-800">
              Profile switched to{' '}
              <strong>{profiles.find((p) => p.id === domainProfile)?.label || domainProfile}</strong> — click{' '}
              <strong>Re-analyze</strong> below to apply its domain checks.
            </p>
          ) : suggestedProfile ? (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] text-indigo-950">
              <span>
                Detected <strong>{suggestedProfile.label}</strong> keywords — Switch profile &amp; re-analyze?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    if (onSwitchProfileAndAnalyze) {
                      onSwitchProfileAndAnalyze(suggestedProfile.id);
                    } else {
                      onDomainProfileChange(suggestedProfile.id);
                    }
                  }}
                  className="rounded-md bg-indigo-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 transition"
                >
                  Switch &amp; Re-analyze
                </button>
                <button
                  type="button"
                  aria-label="Dismiss profile suggestion"
                  onClick={() => setDismissedHintKey(suggestedProfile.key)}
                  className="rounded p-0.5 text-indigo-500 hover:bg-indigo-100 hover:text-indigo-900 transition"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Sample chips */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line/70 px-4 py-2 bg-white no-print">
        <span className="text-[11px] font-medium text-zinc-400 shrink-0 mr-1">Samples:</span>
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onPickSample(s)}
            aria-label={`Load ${s.label} sample request`}
            className="shrink-0 rounded-full border border-line bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:border-zinc-400 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition"
            title={`${s.channel}: ${s.summary}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Main body */}
      <div className="p-4 flex-1 flex flex-col gap-3 min-h-[260px]">
        {showingAnnotated ? (
          <div className="flex flex-col gap-3 flex-1">
            <div className="rounded-xl border border-line bg-[#FCFBF8] p-4 text-[14px] leading-relaxed text-zinc-800 whitespace-pre-wrap font-normal overflow-y-auto max-h-[420px]">
              {segments.map((seg) => {
                if (seg.kind === 'active') {
                  return (
                    <mark
                      key={seg.key}
                      ref={seg.isFirstOfActive ? activeRef : null}
                      title={seg.tooltip}
                      className={`quote-active bg-indigo-100/90 text-indigo-950 border-b-2 border-indigo-500 transition ${
                        seg.isFirstOfActive ? 'rounded-l pl-0.5' : ''
                      } ${seg.isLastOfActive ? 'rounded-r pr-0.5' : ''} ${
                        seg.vagueId ? 'bg-amber-100/90 text-amber-950' : ''
                      }`}
                    >
                      {seg.text}
                    </mark>
                  );
                }
                if (seg.kind === 'vague') {
                  return (
                    <mark
                      key={seg.key}
                      title={seg.tooltip}
                      onClick={() => {
                        if (seg.vagueId) {
                          setSelectedVagueId(seg.vagueId);
                          onSelectVagueTerm(seg.vagueId);
                        }
                      }}
                      className="cursor-pointer rounded bg-amber-100/90 px-0.5 text-amber-950 border-b-2 border-amber-400 hover:bg-amber-200/80 transition"
                    >
                      {seg.text}
                    </mark>
                  );
                }
                if (seg.kind === 'confirmed') {
                  return (
                    <mark
                      key={seg.key}
                      title={seg.tooltip}
                      onClick={() => seg.reqId && onSelectRequirementId(seg.reqId)}
                      className="cursor-pointer rounded bg-emerald-50/90 px-0.5 text-emerald-950 border-b border-emerald-400 hover:bg-emerald-100 transition"
                    >
                      {seg.text}
                    </mark>
                  );
                }
                return <React.Fragment key={seg.key}>{seg.text}</React.Fragment>;
              })}
            </div>

            {/* Highlight legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-600 no-print">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-500" />
                Verified quote
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-100 border border-amber-500" />
                Vague wording (hover or tap)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-100 ring-1 ring-indigo-500" />
                Active citation
              </span>
            </div>

            {/* Detected Vague Terms mini-list */}
            {analysis.vague_terms.length > 0 && (
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 mb-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Flagged Vague Terms ({analysis.vague_terms.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.vague_terms.map((vt) => (
                    <span
                      key={vt.id}
                      className={`inline-flex items-center overflow-hidden rounded-md border text-[11px] transition ${
                        selectedVagueId === vt.id
                          ? 'border-amber-500 bg-amber-100/80 ring-1 ring-amber-400/50'
                          : 'border-amber-300/80 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVagueId((prev) => (prev === vt.id ? null : vt.id));
                          onSelectVagueTerm(vt.id);
                        }}
                        title={`${vt.reason}\nTap to view details & highlight in source`}
                        className="px-2 py-0.5 font-mono text-amber-900 hover:bg-amber-100 transition"
                      >
                        &ldquo;{vt.term}&rdquo;
                      </button>
                      {onAskVagueTerm && (
                        <button
                          type="button"
                          onClick={() => onAskVagueTerm(vt)}
                          title={`Ask client: ${vt.suggested_clarification}`}
                          className="border-l border-amber-200 bg-amber-50/70 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 hover:bg-amber-200/70 transition no-print"
                        >
                          Ask client
                        </button>
                      )}
                    </span>
                  ))}
                </div>

                {/* Mobile-friendly inline explanation panel (replaces hover-only reliance) */}
                {selectedVague && (
                  <div className="mt-2.5 rounded-lg border border-amber-300 bg-white p-2.5 text-[11px] space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-amber-950">
                        <span className="font-mono">&ldquo;{selectedVague.term}&rdquo;</span> — why it&rsquo;s flagged
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedVagueId(null)}
                        aria-label="Close term explanation"
                        className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-zinc-700 leading-snug">{selectedVague.reason}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-amber-900 font-medium">
                        Ask: <span className="font-normal">{selectedVague.suggested_clarification}</span>
                      </p>
                      {onAskVagueTerm && (
                        <button
                          type="button"
                          onClick={() => onAskVagueTerm(selectedVague)}
                          className="shrink-0 rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-700 transition no-print"
                        >
                          + Add to Questions
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2 flex-1">
            <label htmlFor="client-request-input" className="sr-only">
              Paste client project request
            </label>
            <textarea
              id="client-request-input"
              value={inputText}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && inputText.trim() && !loading) {
                  e.preventDefault();
                  onAnalyze();
                }
              }}
              aria-label="Paste client project request"
              placeholder="Paste a raw client message from WhatsApp, Slack, or email...&#10;&#10;Example: “Hey, we need a modern website quickly for our startup. Keep it simple and SEO-friendly, maybe a contact form etc. We'll send copy later.”"
              className="w-full flex-1 min-h-[220px] resize-y rounded-xl border border-line bg-[#FCFBF8] p-3.5 text-[14px] leading-relaxed text-ink placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10 transition"
              maxLength={12000}
            />
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-500">
              <span>Zero-integration · Tip: press <kbd className="rounded border border-zinc-300 bg-white px-1 py-0.5 font-mono text-[10px]">Ctrl/⌘+↵</kbd> to review</span>
              <span className="font-mono">{inputText.length.toLocaleString()} / 12,000</span>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Controls — primary CTA kept prominent, Engine toggle tucked cleanly under Settings */}
        <div className="space-y-2 pt-1 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEngineSettingsOpen((o) => !o)}
                aria-expanded={engineSettingsOpen}
                aria-label="Toggle extraction engine settings"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-zinc-400 transition"
                title={engineBadge.title}
              >
                <Settings2 className="h-3.5 w-3.5 text-zinc-500" />
                <span className={`rounded-full border px-1.5 py-0 text-[10px] font-semibold ${engineBadge.cls}`}>
                  {engineBadge.label}
                </span>
              </button>

              {hasAnalysisForCurrentText && onRunGuardrailDemo && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={onRunGuardrailDemo}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition"
                  title="Injects 1 fabricated $12,500 budget claim so you can watch the Python verifier reject it."
                >
                  <ShieldAlert className="h-3 w-3" />
                  Guardrail Demo
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={loading || !inputText.trim()}
              onClick={onAnalyze}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isSlowAnalyze ? 'Waking server & verifying...' : 'Verifying quotes...'}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {hasAnalysisForCurrentText ? 'Re-analyze' : 'Review Brief'}
                </>
              )}
            </button>
          </div>

          {engineSettingsOpen && (
            <div className="rounded-xl border border-line bg-[#FAF9F6] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-700">
                  <Cpu className="h-3.5 w-3.5 text-zinc-500" />
                  Extraction Engine Mode
                </span>
                <div className="inline-flex rounded-lg border border-line bg-zinc-100/90 p-0.5 text-[11px]">
                  {[
                    { key: 'auto', label: 'Auto', title: 'Uses live LLM when configured, with automatic fallback to local rules on rate limit or outage.' },
                    { key: 'llm', label: 'Live LLM', title: 'Requests live LLM extraction (falls back safely to local rules if unavailable).' },
                    { key: 'deterministic', label: 'Local', title: 'Forces instant deterministic rule-based extraction with zero external API calls.' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.title}
                      onClick={() => onExtractionModeChange(opt.key)}
                      className={`rounded-md px-2 py-0.5 font-medium transition ${
                        extractionMode === opt.key
                          ? 'bg-white text-ink shadow-sm'
                          : 'text-zinc-600 hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <label
                className="inline-flex items-center gap-2 text-[11px] text-zinc-600 cursor-pointer select-none"
                title="Injects one deliberately fabricated AI claim to prove the deterministic Python Quote Verification Layer rejects ungrounded quotes."
              >
                <input
                  type="checkbox"
                  checked={simulateHallucination}
                  onChange={(e) => onToggleSimulateHallucination(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-500"
                />
                <span>Inject 1 fake $12,500 claim on next review (Guardrail test)</span>
              </label>
            </div>
          )}

          {loading && isSlowAnalyze && (
            <p className="text-[11px] text-amber-700 text-right">
              Free-tier hosting can take ~30–50s to wake up on the first request. Hang tight!
            </p>
          )}
        </div>
      </div>

      {/* Verification Audit Strip */}
      {stats && (
        <div className="border-t border-line bg-[#FAF9F6] px-4 py-2.5 space-y-2">
          {analysis.engine === 'deterministic-fallback' && analysis.llm_fallback_reason && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300/90 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <span className="font-semibold">Automatic Fallback Active: </span>
                {analysis.llm_fallback_reason}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAuditOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 text-left text-xs"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                {stats.quotes_verified}/{stats.quotes_checked} claim quotes verified
              </span>
              <span className="text-[11px] font-medium text-amber-800">
                {stats.vague_terms_flagged} vague terms flagged
              </span>
              {stats.quotes_downgraded > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                  {stats.quotes_downgraded} downgraded
                </span>
              )}
              {analysis.engine.startsWith('deterministic') && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900"
                  title="Running deterministic rule-based extractor + Python Quote Verification Layer (zero external LLM dependency)."
                >
                  Deterministic mode
                </span>
              )}
            </div>
            {auditOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
            )}
          </button>

          {auditOpen && (
            <div className="mt-2.5 space-y-2 border-t border-line/70 pt-2.5 text-[11px] text-zinc-600">
              <p className="text-zinc-500">
                Active engine: <span className="font-mono font-medium text-zinc-800">{analysis.engine}</span>
              </p>
              {analysis.llm_fallback_reason && (
                <div className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-zinc-600">
                  <span className="font-medium text-zinc-800">Engine note: </span>
                  {analysis.llm_fallback_reason}
                </div>
              )}
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Every Confirmed and Unclear item was verified verbatim against the pasted source string before rendering.
              </p>
              {downgradedItems.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-rose-900 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                    Guardrail Diff — {downgradedItems.length} claim(s) intercepted before reaching your brief
                  </p>
                  {downgradedItems.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 sm:grid-cols-2 overflow-hidden rounded-xl border border-line bg-white"
                    >
                      <div className="border-b sm:border-b-0 sm:border-r border-line bg-rose-50/60 p-2.5 space-y-1">
                        <span className="inline-block rounded bg-rose-200/70 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-rose-900">
                          Before · Unguarded AI ({item.original_status})
                        </span>
                        <p className="font-medium text-rose-950 line-through decoration-rose-400">
                          {item.title}
                        </p>
                      </div>
                      <div className="bg-emerald-50/40 p-2.5 space-y-1">
                        <span className="inline-block rounded bg-emerald-200/70 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-900">
                          After · BriefReady Verifier ({item.verified_status || item.status})
                        </span>
                        <p className="text-zinc-700 leading-snug">
                          {item.verification_note || 'Downgraded by deterministic quote verifier.'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
