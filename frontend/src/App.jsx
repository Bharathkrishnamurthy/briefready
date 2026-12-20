import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  FileText,
  History,
  Mail,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  ClipboardCheck,
  WifiOff,
} from 'lucide-react';
import SourcePane from './components/SourcePane.jsx';
import ReviewTabs from './components/ReviewTabs.jsx';
import EditableBrief from './components/EditableBrief.jsx';
import Checklist from './components/Checklist.jsx';
import ClientQuestions from './components/ClientQuestions.jsx';
import HistoryDrawer from './components/HistoryDrawer.jsx';
import { FALLBACK_SAMPLES } from './data/samples.js';
import { analyzeBrief, fetchHealth, fetchSamples } from './utils/api.js';
import {
  downloadTextFile,
  formatBriefMarkdown,
  formatBriefPlainText,
  formatChecklistMarkdown,
  formatChecklistText,
  formatClientEmail,
} from './utils/formatters.js';

const STORAGE_KEY = 'briefready_workspace_v1';
const HISTORY_KEY = 'briefready_history_v1';
const MAX_HISTORY = 8;

function loadSavedHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function App() {
  const initial = useState(() => loadSavedState())[0];

  const [samples, setSamples] = useState(FALLBACK_SAMPLES);
  const [backendStatus, setBackendStatus] = useState('checking'); // checking | waking | ok | offline
  const [llmInfo, setLlmInfo] = useState({ configured: false, provider: null, model: null });
  const [extractionMode, setExtractionMode] = useState(initial?.extractionMode || 'auto');
  const [isSlowAnalyze, setIsSlowAnalyze] = useState(false);
  const [inputText, setInputText] = useState(initial?.inputText || '');
  const [projectTitle, setProjectTitle] = useState(initial?.projectTitle || '');
  const [analysis, setAnalysis] = useState(initial?.analysis || null);
  const [briefFields, setBriefFields] = useState(initial?.briefFields || []);
  const [checklist, setChecklist] = useState(initial?.checklist || []);
  const [questions, setQuestions] = useState(initial?.questions || []);
  const [emailSubject, setEmailSubject] = useState(initial?.emailSubject || '');

  const [activeTab, setActiveTab] = useState(initial?.activeTab || 'review');
  const [viewMode, setViewMode] = useState(initial?.analysis ? 'annotated' : 'edit');
  const [mobilePane, setMobilePane] = useState('source'); // 'source' | 'review' (< lg)
  const [simulateHallucination, setSimulateHallucination] = useState(false);

  const [activeHighlight, setActiveHighlight] = useState(null);
  const [activeReqId, setActiveReqId] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [savedAt, setSavedAt] = useState(null);
  const [history, setHistory] = useState(() => loadSavedHistory());
  const [historyOpen, setHistoryOpen] = useState(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(window.__briefreadyToastTimer);
    window.__briefreadyToastTimer = window.setTimeout(() => setToast(''), 2600);
  }, []);

  // Load health & canonical samples with cold-start detection (>3s => "Waking up API server...")
  useEffect(() => {
    let active = true;
    let wakeTimer = null;
    let retryTimer = null;
    let attempt = 0;
    const maxAttempts = 8; // retries gracefully during free-tier Render cold starts (~50s)

    const pingHealth = () => {
      if (!active) return;
      wakeTimer = window.setTimeout(() => {
        if (active) setBackendStatus((prev) => (prev === 'ok' ? prev : 'waking'));
      }, 3000);

      fetchHealth()
        .then((data) => {
          if (!active) return;
          window.clearTimeout(wakeTimer);
          setBackendStatus('ok');
          setLlmInfo({
            configured: Boolean(data?.llm_configured),
            provider: data?.llm_provider || null,
            model: data?.llm_model || null,
          });
          fetchSamples()
            .then((samplesData) => {
              if (active && Array.isArray(samplesData) && samplesData.length > 0) setSamples(samplesData);
            })
            .catch(() => {});
        })
        .catch(() => {
          if (!active) return;
          window.clearTimeout(wakeTimer);
          attempt += 1;
          if (attempt < maxAttempts) {
            setBackendStatus('waking');
            retryTimer = window.setTimeout(pingHealth, 5000);
          } else {
            setBackendStatus('offline');
          }
        });
    };

    pingHealth();

    return () => {
      active = false;
      window.clearTimeout(wakeTimer);
      window.clearTimeout(retryTimer);
    };
  }, []);

  // Persist local history (up to 8 recent briefs, zero backend storage)
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  // Persist workspace locally in browser localStorage
  useEffect(() => {
    try {
      const payload = {
        inputText,
        projectTitle,
        analysis,
        briefFields,
        checklist,
        questions,
        emailSubject,
        activeTab,
        extractionMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      if (analysis || inputText) setSavedAt(new Date());
    } catch {
      // ignore storage quota issues
    }
  }, [inputText, projectTitle, analysis, briefFields, checklist, questions, emailSubject, activeTab, extractionMode]);

  const runAnalysis = useCallback(
    async (overrideText, overrideSimulate) => {
      const textToRun = (overrideText !== undefined ? overrideText : inputText).trim();
      if (!textToRun) {
        setError('Please paste a client project request first.');
        return;
      }
      setLoading(true);
      setIsSlowAnalyze(false);
      setError('');
      setActiveHighlight(null);
      setActiveReqId(null);

      const slowTimer = window.setTimeout(() => {
        setIsSlowAnalyze(true);
      }, 3000);

      try {
        const res = await analyzeBrief({
          text: textToRun,
          projectName: overrideText !== undefined ? '' : projectTitle,
          simulateHallucinationTest:
            overrideSimulate !== undefined ? overrideSimulate : simulateHallucination,
          extractionMode,
        });
        setAnalysis(res);
        setBackendStatus('ok');
        setInputText(res.original_text);
        setProjectTitle(res.project_title);
        setBriefFields(res.brief_fields);
        setChecklist(res.checklist);
        setQuestions(res.questions);
        setEmailSubject(res.email_subject);
        setViewMode('annotated');
        setActiveTab('review');
        setMobilePane('review');
        setHistory((prev) => {
          const entry = {
            request_id: res.request_id,
            projectTitle: res.project_title,
            inputText: res.original_text,
            analysis: res,
            briefFields: res.brief_fields,
            checklist: res.checklist,
            questions: res.questions,
            emailSubject: res.email_subject,
            savedAt: new Date().toISOString(),
          };
          const deduped = prev.filter(
            (e) => e.request_id !== res.request_id && e.inputText.trim() !== res.original_text.trim(),
          );
          return [entry, ...deduped].slice(0, MAX_HISTORY);
        });
        if (res.verification_stats.quotes_downgraded > 0) {
          showToast(
            `Reviewed — guardrail downgraded ${res.verification_stats.quotes_downgraded} ungrounded/vague claim(s)`,
          );
        } else {
          showToast(`Reviewed — ${res.verification_stats.quotes_verified} verbatim quote(s) verified`);
        }
      } catch (err) {
        setError(err.message || 'Could not reach the BriefReady API. Make sure the backend is running.');
      } finally {
        window.clearTimeout(slowTimer);
        setIsSlowAnalyze(false);
        setLoading(false);
      }
    },
    [inputText, projectTitle, simulateHallucination, extractionMode, showToast],
  );

  const handlePickSample = useCallback(
    (sample, autoRun = false) => {
      setInputText(sample.text);
      setError('');
      setActiveHighlight(null);
      setActiveReqId(null);
      if (autoRun) {
        runAnalysis(sample.text, simulateHallucination);
      } else {
        setViewMode('edit');
      }
    },
    [runAnalysis, simulateHallucination],
  );

  const handleLoadHistoryEntry = (entry) => {
    setInputText(entry.inputText);
    setProjectTitle(entry.projectTitle);
    setAnalysis(entry.analysis);
    setBriefFields(entry.briefFields || entry.analysis.brief_fields || []);
    setChecklist(entry.checklist || entry.analysis.checklist || []);
    setQuestions(entry.questions || entry.analysis.questions || []);
    setEmailSubject(entry.emailSubject || entry.analysis.email_subject || '');
    setActiveHighlight(null);
    setActiveReqId(null);
    setViewMode('annotated');
    setActiveTab('review');
    setMobilePane('review');
    setHistoryOpen(false);
    showToast(`Loaded "${entry.projectTitle}"`);
  };

  const handleResetWorkspace = () => {
    setInputText('');
    setProjectTitle('');
    setAnalysis(null);
    setBriefFields([]);
    setChecklist([]);
    setQuestions([]);
    setEmailSubject('');
    setActiveHighlight(null);
    setActiveReqId(null);
    setError('');
    setViewMode('edit');
    setActiveTab('review');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast('Workspace cleared');
  };

  const handleSelectQuote = useCallback((item) => {
    if (!item?.quote_span) return;
    setViewMode('annotated');
    setMobilePane('source');
    setActiveReqId(item.id || null);
    setActiveHighlight({
      start: item.quote_span.start,
      end: item.quote_span.end,
      label: item.title || item.label,
      tooltip: item.source_quote,
    });
  }, []);

  const handleSelectVagueTerm = useCallback(
    (vagueId) => {
      const vt = analysis?.vague_terms?.find((v) => v.id === vagueId);
      if (!vt) return;
      setViewMode('annotated');
      setActiveHighlight({
        start: vt.span.start,
        end: vt.span.end,
        label: vt.term,
        tooltip: `${vt.reason} — Ask: ${vt.suggested_clarification}`,
      });
      // Focus related unclear requirement card if one mentions this term
      const matchedReq = analysis?.requirements?.find(
        (r) =>
          r.status === 'unclear' &&
          ((r.vague_terms || []).some((t) => t.toLowerCase() === vt.term.toLowerCase()) ||
            (r.source_quote || '').toLowerCase().includes(vt.term.toLowerCase())),
      );
      if (matchedReq) {
        setActiveTab('review');
        setActiveReqId(matchedReq.id);
      }
    },
    [analysis],
  );

  const handleSelectRequirementById = useCallback(
    (reqId) => {
      const req = analysis?.requirements?.find((r) => r.id === reqId);
      if (!req) return;
      setActiveTab('review');
      setActiveReqId(req.id);
      if (req.quote_span) {
        setActiveHighlight({
          start: req.quote_span.start,
          end: req.quote_span.end,
          label: req.title,
          tooltip: req.source_quote,
        });
      }
    },
    [analysis],
  );

  const copyToClipboard = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied!`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(`${label} copied!`);
    }
  };

  // Live inline resolution handlers: flips a Missing/Unclear card to Confirmed,
  // recomputes clear-scope stats live, and syncs the answer into Draft Brief.
  const CATEGORY_TO_BRIEF_KEY = {
    deliverables: 'deliverables',
    features: 'features',
    constraints: 'constraints',
    dates: 'timeline',
    responsibilities: 'responsibilities',
    budget: 'budget',
    acceptance: 'acceptance',
  };

  const recomputeStats = (reqs, baseStats) => ({
    ...baseStats,
    total_extracted: reqs.length,
    confirmed_count: reqs.filter((r) => r.status === 'confirmed').length,
    unclear_count: reqs.filter((r) => r.status === 'unclear').length,
    missing_count: reqs.filter((r) => r.status === 'missing').length,
  });

  const handleResolveRequirement = (item, answerText) => {
    if (!analysis || item.id === 'req-guardrail-test') return;
    const updatedReqs = analysis.requirements.map((r) =>
      r.id === item.id
        ? {
            ...r,
            verified_status: r.verified_status || r.status,
            prev_status_before_resolve: r.prev_status_before_resolve || r.status,
            status: 'confirmed',
            user_resolved: true,
            user_resolution: answerText,
          }
        : r,
    );
    setAnalysis({
      ...analysis,
      requirements: updatedReqs,
      verification_stats: recomputeStats(updatedReqs, analysis.verification_stats),
    });

    // Sync into matching Draft Brief field
    const briefKey = CATEGORY_TO_BRIEF_KEY[item.category];
    if (briefKey) {
      setBriefFields((prev) =>
        prev.map((f) => {
          if (f.key !== briefKey) return f;
          const isTbc = !f.value || f.value.trim().toLowerCase() === 'to be confirmed';
          return {
            ...f,
            value: isTbc ? answerText : `${f.value}; ${answerText}`,
            is_confirmed: false,
            source_quote: f.source_quote || null,
          };
        }),
      );
    }

    // Mark any linked question as resolved/excluded from outgoing email
    setQuestions((prev) =>
      prev.map((q) => (q.related_item_id === item.id ? { ...q, included: false } : q)),
    );
    showToast('Resolved & synced to Draft Brief!');
  };

  const handleUndoResolveRequirement = (reqId) => {
    if (!analysis) return;
    const updatedReqs = analysis.requirements.map((r) =>
      r.id === reqId
        ? {
            ...r,
            status: r.prev_status_before_resolve || 'missing',
            user_resolved: false,
            user_resolution: null,
            prev_status_before_resolve: undefined,
          }
        : r,
    );
    setAnalysis({
      ...analysis,
      requirements: updatedReqs,
      verification_stats: recomputeStats(updatedReqs, analysis.verification_stats),
    });
    setQuestions((prev) =>
      prev.map((q) => (q.related_item_id === reqId ? { ...q, included: true } : q)),
    );
    showToast('Restored original status');
  };

  // Brief edit handlers
  const handleUpdateField = (key, value) => {
    setBriefFields((prev) =>
      prev.map((f) =>
        f.key === key
          ? {
              ...f,
              value,
              is_confirmed:
                value.trim().toLowerCase() === 'to be confirmed'
                  ? false
                  : f.source_quote
                    ? f.is_confirmed
                    : false,
            }
          : f,
      ),
    );
  };

  const handleResetFieldTbc = (key) => {
    setBriefFields((prev) =>
      prev.map((f) =>
        f.key === key ? { ...f, value: 'To be confirmed', is_confirmed: false, source_quote: null } : f,
      ),
    );
  };

  // Checklist handlers
  const handleAddChecklistFromReq = (req) => {
    const exists = checklist.some((c) => c.label.toLowerCase() === req.title.toLowerCase());
    if (exists) {
      showToast('Already in deliverables checklist');
      return;
    }
    setChecklist((prev) => [
      ...prev,
      {
        id: `chk-user-${Date.now()}`,
        label: req.title,
        category: req.category,
        status: req.status === 'confirmed' && req.quote_verified ? 'confirmed' : 'tbc',
        source_quote: req.source_quote,
        quote_verified: req.quote_verified,
        quote_span: req.quote_span,
        done: false,
      },
    ]);
    showToast('Added to Deliverables Checklist');
  };

  const handleAddChecklistItem = (label) => {
    setChecklist((prev) => [
      ...prev,
      {
        id: `chk-user-${Date.now()}`,
        label,
        category: 'deliverables',
        status: 'tbc',
        source_quote: null,
        quote_verified: false,
        quote_span: null,
        done: false,
      },
    ]);
  };

  // Questions handlers
  const handleAddQuestion = (text) => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-user-${Date.now()}`,
        question: text,
        why_it_matters: 'Custom clarification added by reviewer.',
        risk: 'medium',
        category: 'other',
        included: true,
      },
    ]);
  };

  const handleAskVagueTerm = (vt) => {
    const prompt = vt.suggested_clarification || `Could you clarify what you mean by "${vt.term}"?`;
    const alreadyExists = questions.some(
      (q) =>
        q.question.toLowerCase().includes(vt.term.toLowerCase()) ||
        (q.why_it_matters || '').toLowerCase().includes(vt.term.toLowerCase()) ||
        q.question.toLowerCase() === prompt.toLowerCase(),
    );
    if (!alreadyExists) {
      setQuestions((prev) => [
        ...prev,
        {
          id: `q-vt-${Date.now()}`,
          question: prompt,
          why_it_matters: `Clarifies flagged vague term "${vt.term}" — ${vt.reason}`,
          risk: 'medium',
          category: 'other',
          included: true,
        },
      ]);
      showToast(`Added question for "${vt.term}"`);
    } else {
      showToast(`Opened Questions — "${vt.term}" is already covered`);
    }
    setActiveTab('questions');
  };

  const tabs = [
    {
      id: 'review',
      label: 'Review',
      icon: ShieldCheck,
      count: analysis?.requirements?.length || 0,
    },
    {
      id: 'brief',
      label: 'Draft Brief',
      icon: FileText,
      count: briefFields.filter((f) => f.is_confirmed).length,
    },
    {
      id: 'checklist',
      label: 'Checklist',
      icon: CheckSquare,
      count: checklist.length,
    },
    {
      id: 'questions',
      label: 'Questions',
      icon: Mail,
      count: questions.filter((q) => q.included).length,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white shadow-sm">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-ink">BriefReady</h1>
                <span className="hidden sm:inline-flex items-center rounded-full border border-line bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                  Quote-Grounded Review
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 truncate">
                Separate confirmed facts from vague wording &amp; missing decisions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {analysis && (
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                aria-label="Project title"
                placeholder="Project title"
                className="hidden md:block w-48 rounded-lg border border-line bg-[#FCFBF8] px-2.5 py-1 text-xs font-medium text-ink focus:border-zinc-400 focus:bg-white focus:outline-none"
              />
            )}

            {backendStatus === 'waking' ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800"
                title="Free-tier hosting can take ~30–50 seconds to wake up after inactivity. Retrying automatically..."
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                Waking up API server...
              </span>
            ) : backendStatus === 'offline' ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700"
                title="Start the FastAPI backend on port 8000 or set VITE_API_URL"
              >
                <WifiOff className="h-3 w-3" />
                API offline
              </span>
            ) : backendStatus === 'ok' ? (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                API ready
              </span>
            ) : null}

            {savedAt && (
              <span className="hidden lg:inline text-[11px] text-zinc-400">
                Saved locally
              </span>
            )}

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Open recent briefs history"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">History</span>
              {history.length > 0 && (
                <span className="rounded-full bg-zinc-100 px-1.5 py-0 font-mono text-[10px] text-zinc-600">
                  {history.length}
                </span>
              )}
            </button>

            {(analysis || inputText) && (
              <button
                type="button"
                onClick={handleResetWorkspace}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Print-only title block */}
      <div className="hidden print-only px-6 pt-6 pb-2 border-b border-zinc-200">
        <h1 className="text-xl font-bold text-ink">{projectTitle || 'Draft Project Brief'}</h1>
        <p className="text-xs text-zinc-500">Generated and quote-verified by BriefReady</p>
      </div>

      {/* Main Split-Pane Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        {/* Responsive Source | Review Switcher (< lg / high display scaling) */}
        <div
          role="tablist"
          aria-label="Workspace view switcher"
          className="mb-4 flex rounded-xl border border-line bg-white p-1 shadow-sm lg:hidden no-print"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'source'}
            onClick={() => setMobilePane('source')}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition ${
              mobilePane === 'source' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-ink'
            }`}
          >
            1. Client Request
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'review'}
            onClick={() => setMobilePane('review')}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition ${
              mobilePane === 'review' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-ink'
            }`}
          >
            2. Review {analysis ? `(${analysis.requirements.length})` : ''}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[44%_minmax(0,1fr)] items-start">
          {/* Left Pane: Source Request & Highlighting */}
          <div className={`${mobilePane === 'source' ? 'block' : 'hidden'} lg:block lg:sticky lg:top-[68px]`}>
            <SourcePane
              inputText={inputText}
              onInputChange={(val) => setInputText(val)}
              samples={samples}
              onPickSample={(s) => handlePickSample(s, false)}
              onAnalyze={() => runAnalysis()}
              loading={loading}
              isSlowAnalyze={isSlowAnalyze}
              error={error}
              analysis={analysis}
              activeHighlight={activeHighlight}
              onSelectVagueTerm={handleSelectVagueTerm}
              onAskVagueTerm={handleAskVagueTerm}
              onSelectRequirementId={handleSelectRequirementById}
              simulateHallucination={simulateHallucination}
              onToggleSimulateHallucination={setSimulateHallucination}
              onRunGuardrailDemo={() => {
                setSimulateHallucination(true);
                runAnalysis(inputText, true);
              }}
              extractionMode={extractionMode}
              onExtractionModeChange={setExtractionMode}
              llmInfo={llmInfo}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          </div>

          {/* Right Pane: Structured Brief Review Output */}
          <section
            aria-label="Structured brief review output"
            className={`${mobilePane === 'review' ? 'block' : 'hidden'} lg:block rounded-2xl border border-line bg-white shadow-card overflow-hidden`}
          >
            {loading ? (
              <div className="p-6 space-y-4 animate-pulse" aria-busy="true" aria-label="Analyzing project request">
                <div className="flex gap-2">
                  <div className="h-8 w-24 rounded-lg bg-zinc-200/80" />
                  <div className="h-8 w-28 rounded-lg bg-zinc-200/60" />
                  <div className="h-8 w-24 rounded-lg bg-zinc-200/60" />
                </div>
                <div className="h-14 w-full rounded-xl bg-zinc-100 border border-line" />
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="rounded-xl border border-line p-4 space-y-2.5">
                      <div className="flex gap-2">
                        <div className="h-5 w-20 rounded-full bg-zinc-200/80" />
                        <div className="h-5 w-16 rounded-md bg-zinc-100" />
                      </div>
                      <div className="h-4 w-2/3 rounded bg-zinc-200/80" />
                      <div className="h-3 w-full rounded bg-zinc-100" />
                      <div className="h-10 w-full rounded-lg bg-zinc-100/80" />
                    </div>
                  ))}
                </div>
              </div>
            ) : !analysis ? (
              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Deterministic Quote Verification
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-ink">
                    Stop guessing what clients meant.
                  </h2>
                  <p className="text-sm leading-relaxed text-zinc-600">
                    Paste any informal message from WhatsApp, Slack, or email on the left. BriefReady extracts stated facts, verifies every quote verbatim, flags vague wording, locks unresolved fields to <span className="font-semibold text-rose-700">To be confirmed</span>, and drafts ready-to-send client questions.
                  </p>
                </div>

                {/* 3-State Mini Legend */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
                    <p className="text-xs font-semibold text-emerald-900">Confirmed</p>
                    <p className="mt-1 text-[11px] text-emerald-800/80">
                      Backed by an exact verbatim quote found inside the pasted request.
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-3">
                    <p className="text-xs font-semibold text-amber-900">Unclear</p>
                    <p className="mt-1 text-[11px] text-amber-800/80">
                      Contains ambiguous terms like &ldquo;modern&rdquo;, &ldquo;ASAP&rdquo;, &ldquo;simple&rdquo;, or &ldquo;etc.&rdquo;
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3">
                    <p className="text-xs font-semibold text-rose-900">Missing / TBC</p>
                    <p className="mt-1 text-[11px] text-rose-800/80">
                      Unstated decisions or rejected claims—never silently invented.
                    </p>
                  </div>
                </div>

                {/* One-click try samples */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Try a realistic request in one click
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {samples.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handlePickSample(s, true)}
                        disabled={loading}
                        className="group text-left rounded-xl border border-line bg-[#FCFBF8] p-3.5 hover:border-zinc-900 hover:bg-white transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{s.label}</span>
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                            {s.channel}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500 line-clamp-2">{s.summary}</p>
                        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 group-hover:text-zinc-900">
                          <Sparkles className="h-3 w-3" />
                          Review now
                          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Right Pane Header & Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5 bg-[#FCFCFA] no-print">
                  <div
                    role="tablist"
                    aria-label="Brief review sections"
                    className="flex items-center gap-1 overflow-x-auto"
                  >
                    {tabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          id={`tab-${tab.id}`}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-controls={`panel-${tab.id}`}
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 transition ${
                            isActive
                              ? 'bg-zinc-900 text-white shadow-sm'
                              : 'text-zinc-600 hover:bg-zinc-100 hover:text-ink'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{tab.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0 text-[10px] font-mono ${
                              isActive ? 'bg-white/20 text-white' : 'bg-zinc-200/80 text-zinc-600'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Tab Content */}
                <div
                  id={`panel-${activeTab}`}
                  role="tabpanel"
                  aria-labelledby={`tab-${activeTab}`}
                  className="p-4"
                >
                  {activeTab === 'review' && (
                    <ReviewTabs
                      requirements={analysis.requirements}
                      questions={questions}
                      stats={analysis.verification_stats}
                      activeReqId={activeReqId}
                      onSelectQuote={handleSelectQuote}
                      onAddChecklistFromReq={handleAddChecklistFromReq}
                      onOpenQuestions={() => setActiveTab('questions')}
                      onQuickCopyEmail={() =>
                        copyToClipboard(
                          formatClientEmail({ subject: emailSubject, projectTitle, questions }),
                          'Client email',
                        )
                      }
                      onResolveRequirement={handleResolveRequirement}
                      onUndoResolveRequirement={handleUndoResolveRequirement}
                    />
                  )}

                  {activeTab === 'brief' && (
                    <EditableBrief
                      briefFields={briefFields}
                      onUpdateField={handleUpdateField}
                      onResetFieldTbc={handleResetFieldTbc}
                      onCopyBrief={() =>
                        copyToClipboard(
                          formatBriefMarkdown({
                            projectTitle,
                            originalText: analysis.original_text,
                            briefFields,
                            checklist,
                            questions,
                            stats: analysis.verification_stats,
                          }),
                          'Draft Brief (Markdown)',
                        )
                      }
                      onCopyBriefPlainText={() =>
                        copyToClipboard(
                          formatBriefPlainText({
                            projectTitle,
                            originalText: analysis.original_text,
                            briefFields,
                            checklist,
                            questions,
                            stats: analysis.verification_stats,
                          }),
                          'Draft Brief (Plain Text)',
                        )
                      }
                      onDownloadBrief={() => {
                        const md = formatBriefMarkdown({
                          projectTitle,
                          originalText: analysis.original_text,
                          briefFields,
                          checklist,
                          questions,
                          stats: analysis.verification_stats,
                        });
                        const slug = (projectTitle || 'brief')
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/(^-|-$)/g, '');
                        downloadTextFile(`${slug || 'briefready'}-brief.md`, md);
                        showToast('Downloaded Markdown brief');
                      }}
                      onPrintBrief={() => window.print()}
                    />
                  )}

                  {activeTab === 'checklist' && (
                    <Checklist
                      checklist={checklist}
                      onToggleDone={(id) =>
                        setChecklist((prev) =>
                          prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
                        )
                      }
                      onUpdateLabel={(id, label) =>
                        setChecklist((prev) =>
                          prev.map((item) => (item.id === id ? { ...item, label } : item)),
                        )
                      }
                      onToggleStatus={(id) =>
                        setChecklist((prev) =>
                          prev.map((item) =>
                            item.id === id
                              ? { ...item, status: item.status === 'confirmed' ? 'tbc' : 'confirmed' }
                              : item,
                          ),
                        )
                      }
                      onAddItem={handleAddChecklistItem}
                      onRemoveItem={(id) => setChecklist((prev) => prev.filter((item) => item.id !== id))}
                      onCopyChecklist={() =>
                        copyToClipboard(formatChecklistText(projectTitle, checklist), 'Checklist')
                      }
                      onCopyChecklistMarkdown={() =>
                        copyToClipboard(
                          formatChecklistMarkdown(projectTitle, checklist),
                          'Checklist (Markdown)',
                        )
                      }
                      onSelectQuote={handleSelectQuote}
                    />
                  )}

                  {activeTab === 'questions' && (
                    <ClientQuestions
                      questions={questions}
                      emailSubject={emailSubject}
                      projectTitle={projectTitle}
                      onSubjectChange={setEmailSubject}
                      onToggleInclude={(id) =>
                        setQuestions((prev) =>
                          prev.map((q) => (q.id === id ? { ...q, included: !q.included } : q)),
                        )
                      }
                      onUpdateQuestion={(id, text) =>
                        setQuestions((prev) =>
                          prev.map((q) => (q.id === id ? { ...q, question: text } : q)),
                        )
                      }
                      onAddQuestion={handleAddQuestion}
                      onRemoveQuestion={(id) => setQuestions((prev) => prev.filter((q) => q.id !== id))}
                      onCopyEmail={(emailText) => copyToClipboard(emailText, 'Client email')}
                    />
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-line/70 bg-white/60 py-3 px-6 text-center text-[11px] text-zinc-500 no-print">
        BriefReady · Built by <span className="font-semibold text-zinc-700">BHARATH BUILDS</span> for CodeWarriors India 2026 (Round 2) · Stateless processing, edits saved only in your browser
      </footer>

      {/* Local Recent Briefs History Drawer */}
      <HistoryDrawer
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        items={history}
        activeRequestId={analysis?.request_id}
        onLoadEntry={handleLoadHistoryEntry}
        onDeleteEntry={(reqId) => setHistory((prev) => prev.filter((e) => e.request_id !== reqId))}
        onClearAll={() => {
          setHistory([]);
          try {
            localStorage.removeItem(HISTORY_KEY);
          } catch {
            // ignore
          }
          showToast('History cleared');
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-elevated no-print"
        >
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
