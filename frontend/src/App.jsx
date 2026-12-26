import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  FileText,
  History,
  Mail,
  RotateCcw,
  Share2,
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
import ClientSignOffView from './components/ClientSignOffView.jsx';
import { FALLBACK_SAMPLES } from './data/samples.js';
import { FALLBACK_PROFILES } from './data/profiles.js';
import {
  analyzeBrief,
  fetchHealth,
  fetchProfiles,
  fetchSamples,
  resolveClientReply,
} from './utils/api.js';
import {
  buildClientSafeSnapshot,
  buildShareUrlFromToken,
  decodeShareSnapshot,
  encodeShareSnapshot,
  extractShareTokenFromHash,
} from './utils/shareSnapshot.js';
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
  const [profiles, setProfiles] = useState(FALLBACK_PROFILES);
  const [domainProfile, setDomainProfile] = useState(initial?.domainProfile || 'general');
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
  const [replyHistory, setReplyHistory] = useState(initial?.replyHistory || []);
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [signOffOpen, setSignOffOpen] = useState(false);
  const [sharedSnapshot, setSharedSnapshot] = useState(null);
  const [shareError, setShareError] = useState('');
  const [showDemoStrip, setShowDemoStrip] = useState(true);

  const [activeTab, setActiveTab] = useState(initial?.activeTab || 'review');
  const [viewMode, setViewMode] = useState(initial?.analysis ? 'annotated' : 'edit');
  const [mobilePane, setMobilePane] = useState('source'); // 'source' | 'review' (< lg)
  const [simulateHallucination, setSimulateHallucination] = useState(false);

  const [activeHighlight, setActiveHighlight] = useState(null);
  const [activeReplyHighlight, setActiveReplyHighlight] = useState(null);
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

  // Detect standalone read-only share URL (#/share/...) on load & hash change
  useEffect(() => {
    const checkHash = async () => {
      const token = extractShareTokenFromHash(window.location.hash);
      if (!token) {
        setSharedSnapshot(null);
        setShareError('');
        return;
      }
      try {
        const decoded = await decodeShareSnapshot(token);
        setSharedSnapshot(decoded);
        setShareError('');
      } catch (err) {
        setSharedSnapshot(null);
        setShareError(err?.message || 'Could not open this shared brief link.');
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Load health, samples & domain profiles with cold-start detection (>3s => "Waking up API server...")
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
          fetchProfiles()
            .then((profData) => {
              if (active && Array.isArray(profData) && profData.length > 0) setProfiles(profData);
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
        domainProfile,
        replyHistory,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      if (analysis || inputText) setSavedAt(new Date());
    } catch {
      // ignore storage quota issues
    }
  }, [inputText, projectTitle, analysis, briefFields, checklist, questions, emailSubject, activeTab, extractionMode, domainProfile, replyHistory]);

  const runAnalysis = useCallback(
    async (overrideText, overrideSimulate, overrideProfile) => {
      const textToRun = (overrideText !== undefined ? overrideText : inputText).trim();
      if (!textToRun) {
        setError('Please paste a client project request first.');
        return;
      }
      const activeProfile = overrideProfile !== undefined ? overrideProfile : domainProfile;
      setLoading(true);
      setIsSlowAnalyze(false);
      setError('');
      setActiveHighlight(null);
      setActiveReplyHighlight(null);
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
          domainProfile: activeProfile,
        });
        setAnalysis(res);
        setBackendStatus('ok');
        setInputText(res.original_text);
        setProjectTitle(res.project_title);
        setBriefFields(res.brief_fields);
        setChecklist(res.checklist);
        setQuestions(res.questions);
        setEmailSubject(res.email_subject);
        setReplyHistory([]);
        setReplyError('');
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
    [inputText, projectTitle, simulateHallucination, extractionMode, domainProfile, showToast],
  );

  const handlePickSample = useCallback(
    (sample, autoRun = false) => {
      setInputText(sample.text);
      setProjectTitle('');
      setError('');
      setActiveHighlight(null);
      setActiveReplyHighlight(null);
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
    setReplyHistory([]);
    setReplyError('');
    setSignOffOpen(false);
    setActiveHighlight(null);
    setActiveReplyHighlight(null);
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

  const handleSelectQuote = useCallback((item, replyOverride = null) => {
    if (replyOverride && replyOverride.quote_span) {
      setActiveHighlight(null);
      setActiveReqId(item.id || null);
      setActiveReplyHighlight({
        turnNumber: replyOverride.turnNumber,
        start: replyOverride.quote_span.start,
        end: replyOverride.quote_span.end,
        label: item.title || item.label,
      });
      return;
    }
    if (!item?.quote_span) return;
    if (item.resolved_in_turn) {
      setActiveHighlight(null);
      setActiveReqId(item.id || null);
      setActiveReplyHighlight({
        turnNumber: item.resolved_in_turn,
        start: item.quote_span.start,
        end: item.quote_span.end,
        label: item.title || item.label,
      });
      return;
    }
    setActiveReplyHighlight(null);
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

  // Improvement 1: Multi-Turn Client Reply Resolution Handler
  const handleSubmitClientReply = async (replyText) => {
    if (!analysis) return false;
    setReplyLoading(true);
    setReplyError('');
    const nextTurn = replyHistory.length + 2;
    const prevStats = analysis.verification_stats;
    const prevTotal = Math.max(
      1,
      (prevStats.confirmed_count || 0) + (prevStats.unclear_count || 0) + (prevStats.missing_count || 0),
    );
    const beforePct = Math.round(((prevStats.confirmed_count || 0) / prevTotal) * 100);

    // Snapshot for crisp 1-click Undo Turn
    const prevSnapshot = {
      analysis,
      briefFields,
      checklist,
      questions,
    };

    try {
      const res = await resolveClientReply({
        originalText: analysis.original_text,
        replyText,
        currentItems: analysis.requirements,
        turnNumber: nextTurn,
        domainProfile,
        extractionMode,
      });

      const updatesById = new Map(res.resolved_updates.map((u) => [u.item_id, u]));
      const resolvedIds = new Set();

      const cleanConfirmedTitle = (title, category) => {
        if (!/^unclear\b/i.test(title || '')) return title;
        const map = {
          dates: 'Confirmed timeline & launch dates',
          budget: 'Confirmed budget & terms',
          responsibilities: 'Confirmed content & asset handoff',
          deliverables: 'Confirmed deliverable scope',
          features: 'Confirmed feature scope',
          constraints: 'Confirmed technical constraints',
          acceptance: 'Confirmed acceptance criteria',
        };
        return map[category] || title.replace(/^unclear\s+/i, '');
      };

      const updatedReqs = analysis.requirements.map((r) => {
        const u = updatesById.get(r.id);
        if (!u) return r;
        if (u.quote_verified && u.new_status === 'confirmed') {
          resolvedIds.add(r.id);
          return {
            ...r,
            title: cleanConfirmedTitle(r.title, r.category),
            status: 'confirmed',
            source_quote: u.source_quote,
            quote_verified: true,
            quote_span: u.quote_span,
            quote_indices: u.quote_indices,
            verification_note: u.verification_note,
            detail: u.resolved_answer || r.detail,
            resolved_in_turn: nextTurn,
            reply_quote: null,
            reply_quote_span: null,
            reply_turn: null,
            vague_terms: [],
          };
        }
        if (u.quote_verified && u.new_status === 'unclear') {
          return {
            ...r,
            status: 'unclear',
            verification_note: u.verification_note,
            reply_quote: u.source_quote,
            reply_quote_span: u.quote_span,
            reply_turn: nextTurn,
            detail: r.source_quote
              ? r.detail
              : `${u.verification_note || r.detail}`,
          };
        }
        return {
          ...r,
          verification_note: u.verification_note || r.verification_note,
        };
      });

      const mergedReqs = [...updatedReqs, ...(res.new_scope_items || [])];
      const nextStats = {
        ...prevStats,
        total_extracted: mergedReqs.length,
        confirmed_count: mergedReqs.filter((r) => r.status === 'confirmed').length,
        unclear_count: mergedReqs.filter((r) => r.status === 'unclear').length,
        missing_count: mergedReqs.filter((r) => r.status === 'missing').length,
        quotes_checked: (prevStats.quotes_checked || 0) + (res.quotes_checked || 0),
        quotes_verified: (prevStats.quotes_verified || 0) + (res.quotes_verified || 0),
        quotes_downgraded: (prevStats.quotes_downgraded || 0) + (res.quotes_downgraded || 0),
      };
      const nextTotal = Math.max(
        1,
        nextStats.confirmed_count + nextStats.unclear_count + nextStats.missing_count,
      );
      const afterPct = Math.round((nextStats.confirmed_count / nextTotal) * 100);

      setAnalysis({
        ...analysis,
        requirements: mergedReqs,
        verification_stats: nextStats,
      });

      // Sync newly confirmed answers into matching Draft Brief fields
      setBriefFields((prev) =>
        prev.map((f) => {
          const matchingUpdate = res.resolved_updates.find(
            (u) =>
              u.quote_verified &&
              u.new_status === 'confirmed' &&
              CATEGORY_TO_BRIEF_KEY[u.category] === f.key,
          );
          if (!matchingUpdate) return f;
          const isTbc = !f.value || f.value.trim().toLowerCase() === 'to be confirmed';
          return {
            ...f,
            value: isTbc ? matchingUpdate.resolved_answer : `${f.value}; ${matchingUpdate.resolved_answer}`,
            is_confirmed: true,
            source_quote: matchingUpdate.source_quote,
          };
        }),
      );

      // Update checklist items linked to resolved requirements or new scope items
      setChecklist((prev) => {
        const updated = prev.map((c) => {
          if (c.id.startsWith('chk-') && resolvedIds.has(c.id.slice(4))) {
            return { ...c, status: 'confirmed', label: c.label.replace(/\s*\(to be confirmed\)\s*$/i, '') };
          }
          const matchedUpdate = res.resolved_updates.find(
            (u) =>
              u.quote_verified &&
              u.new_status === 'confirmed' &&
              c.category === u.category &&
              c.status === 'tbc',
          );
          if (matchedUpdate) {
            return {
              ...c,
              status: 'confirmed',
              label: c.label.replace(/\s*\(to be confirmed\)\s*$/i, ''),
              source_quote: matchedUpdate.source_quote,
              quote_verified: true,
            };
          }
          return c;
        });
        const extras = (res.new_scope_items || [])
          .filter((ni) => ni.status === 'confirmed')
          .map((ni) => ({
            id: `chk-${ni.id}`,
            label: ni.title,
            category: ni.category,
            status: 'confirmed',
            source_quote: ni.source_quote,
            quote_verified: true,
            done: false,
          }));
        return [...updated, ...extras];
      });

      // Auto-exclude questions linked to items that are now Confirmed (plus unlinked exact-topic vague follow-ups)
      const confirmedCats = new Set(
        res.resolved_updates
          .filter((u) => u.quote_verified && u.new_status === 'confirmed')
          .map((u) => u.category),
      );
      setQuestions((prev) =>
        prev.map((q) => {
          if (q.related_item_id && resolvedIds.has(q.related_item_id)) {
            return { ...q, included: false, answered_in_turn: nextTurn };
          }
          const qLow = (q.question || '').toLowerCase();
          if (
            confirmedCats.has('budget') &&
            /\b(budget range|target budget|allocated for this project)\b/.test(qLow)
          ) {
            return { ...q, included: false, answered_in_turn: nextTurn };
          }
          if (
            confirmedCats.has('dates') &&
            /\b(specific date next week|turnaround window|target launch date|earliest acceptable launch)\b/.test(qLow)
          ) {
            return { ...q, included: false, answered_in_turn: nextTurn };
          }
          return q;
        }),
      );

      setReplyHistory((prev) => [
        {
          turnNumber: nextTurn,
          replyText,
          engine: res.engine,
          resolvedCount: res.confirmed_delta,
          partialUnclearCount: res.resolved_updates.filter(
            (u) => u.quote_verified && u.new_status === 'unclear',
          ).length,
          newScopeCount: (res.new_scope_items || []).length,
          quotesChecked: res.quotes_checked,
          quotesVerified: res.quotes_verified,
          beforePct,
          afterPct,
          prevSnapshot,
        },
        ...prev,
      ]);

      showToast(
        `Turn ${nextTurn} verified: ${res.confirmed_delta} flipped Confirmed (${beforePct}% → ${afterPct}%)`,
      );
      return true;
    } catch (err) {
      setReplyError(err.message || 'Could not reconcile reply right now.');
      return false;
    } finally {
      setReplyLoading(false);
    }
  };

  const handleUndoLastTurn = () => {
    if (replyHistory.length === 0) return;
    const [latest, ...rest] = replyHistory;
    if (latest?.prevSnapshot) {
      setAnalysis(latest.prevSnapshot.analysis);
      setBriefFields(latest.prevSnapshot.briefFields);
      setChecklist(latest.prevSnapshot.checklist);
      setQuestions(latest.prevSnapshot.questions);
    }
    setReplyHistory(rest);
    setActiveReplyHighlight(null);
    showToast(`Undid Turn ${latest.turnNumber} reply`);
  };

  // Improvement 3: Shareable Read-Only Brief Link
  const activeProfileObj = profiles.find((p) => p.id === domainProfile) || profiles[0];
  const currentSnapshot = analysis
    ? buildClientSafeSnapshot({
        projectTitle,
        domainProfileLabel: analysis.domain_profile_label || activeProfileObj?.label,
        analysis,
        briefFields,
        checklist,
        questions,
        replyHistory,
      })
    : null;

  const handleCopyShareLink = async () => {
    if (!currentSnapshot) return '';
    const token = await encodeShareSnapshot(currentSnapshot);
    const url = buildShareUrlFromToken(token);
    await copyToClipboard(url, 'Shareable read-only link');
    return url;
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

  // Standalone Read-Only Shared Brief Route (#/share/...)
  if (sharedSnapshot) {
    return (
      <ClientSignOffView
        snapshot={sharedSnapshot}
        isStandalone
        onOpenApp={() => {
          window.location.hash = '';
          setSharedSnapshot(null);
        }}
      />
    );
  }

  if (shareError) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 text-center space-y-3">
          <h1 className="text-base font-bold text-ink">Invalid Shared Brief Link</h1>
          <p className="text-xs text-zinc-600">{shareError}</p>
          <button
            type="button"
            onClick={() => {
              window.location.hash = '';
              setShareError('');
            }}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition"
          >
            Open BriefReady
          </button>
        </div>
      </div>
    );
  }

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

            {analysis && (
              <button
                type="button"
                onClick={() => setSignOffOpen(true)}
                aria-label="Open Client Sign-Off Preview and Shareable Brief"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 transition"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Client Sign-Off</span>
              </button>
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
        {/* Subtle 2-Min Judge Demo Flow Step Strip */}
        {showDemoStrip && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/70 bg-white px-3.5 py-2 shadow-sm no-print">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              <span className="font-semibold text-indigo-900 mr-1">2-Min Demo Flow:</span>
              {[
                { label: '1. Pick Profile', done: Boolean(analysis) || domainProfile !== 'general' },
                { label: '2. Analyze', done: Boolean(analysis) },
                { label: '3. Reply (Turn 2)', done: replyHistory.length > 0 },
                {
                  label: '4. Sign-Off PDF',
                  done: signOffOpen,
                  onClick: analysis ? () => setSignOffOpen(true) : undefined,
                },
              ].map((step, idx, arr) => (
                <React.Fragment key={step.label}>
                  <button
                    type="button"
                    disabled={!step.onClick}
                    onClick={step.onClick}
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium transition ${
                      step.done
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : step.onClick
                          ? 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 cursor-pointer'
                          : 'border-line bg-[#FAF9F6] text-zinc-600 cursor-default'
                    }`}
                  >
                    {step.done && <Check className="h-2.5 w-2.5" />}
                    {step.label}
                  </button>
                  {idx < arr.length - 1 && <ArrowRight className="h-3 w-3 text-zinc-300" />}
                </React.Fragment>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowDemoStrip(false)}
              aria-label="Hide demo flow guide"
              className="text-[10px] font-medium text-zinc-400 hover:text-zinc-700 transition"
            >
              Hide
            </button>
          </div>
        )}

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
              profiles={profiles}
              domainProfile={domainProfile}
              onDomainProfileChange={setDomainProfile}
              onSwitchProfileAndAnalyze={(nextProfile) => {
                setDomainProfile(nextProfile);
                if (inputText.trim()) {
                  runAnalysis(undefined, simulateHallucination, nextProfile);
                }
              }}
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
                      domainProfileLabel={analysis.domain_profile_label || activeProfileObj?.label}
                      sampleReply={activeProfileObj?.sample_reply}
                      replyHistory={replyHistory}
                      activeReplyHighlight={activeReplyHighlight}
                      replyLoading={replyLoading}
                      replyError={replyError}
                      onSubmitReply={handleSubmitClientReply}
                      onUndoLastTurn={handleUndoLastTurn}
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
        BriefReady · Built by <span className="font-semibold text-zinc-700">BHARATH BUILDS</span> for CodeWarriors India 2026 (Round 3 Final) · Stateless processing, edits saved only in your browser
      </footer>

      {/* Client-Safe Sign-Off Preview Modal & Formatted PDF / Share Link */}
      {signOffOpen && currentSnapshot && (
        <ClientSignOffView
          snapshot={currentSnapshot}
          onCopyShareLink={handleCopyShareLink}
          onClose={() => setSignOffOpen(false)}
        />
      )}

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
