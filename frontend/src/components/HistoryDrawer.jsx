import React from 'react';
import { Clock, History, Trash2, X } from 'lucide-react';

function scopeColorClass(pct) {
  if (pct >= 85) return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (pct >= 50) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-rose-200 bg-rose-50 text-rose-800';
}

function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function HistoryDrawer({
  isOpen,
  onClose,
  items,
  activeRequestId,
  onLoadEntry,
  onDeleteEntry,
  onClearAll,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-900/20 backdrop-blur-[1px] no-print"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label="Recent briefs history"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-sm flex-col border-l border-line bg-white shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3 bg-[#FCFCFA]">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-zinc-700" />
            <div>
              <h2 className="text-sm font-bold text-ink leading-tight">Recent Briefs</h2>
              <p className="text-[11px] text-zinc-500">Stored locally in your browser only</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-zinc-500">
              No saved reviews yet. Analyze a client request to build your local comparison history.
            </div>
          ) : (
            items.map((entry) => {
              const isActive = entry.request_id === activeRequestId;
              const stats = entry.analysis?.verification_stats;
              const total = Math.max(
                1,
                (stats?.confirmed_count || 0) + (stats?.unclear_count || 0) + (stats?.missing_count || 0),
              );
              const pct = stats ? Math.round(((stats.confirmed_count || 0) / total) * 100) : 0;
              const engineShort = (entry.analysis?.engine || '').includes('gemini')
                ? 'gemini'
                : (entry.analysis?.engine || '').includes('fallback')
                  ? 'fallback'
                  : 'local';

              return (
                <div
                  key={entry.request_id}
                  className={`group rounded-xl border p-3 transition ${
                    isActive
                      ? 'border-zinc-900 bg-[#FAF9F6] shadow-sm'
                      : 'border-line bg-white hover:border-zinc-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadEntry(entry)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${scopeColorClass(pct)}`}
                        >
                          {pct}% clear
                        </span>
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                          {engineShort}
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-semibold text-zinc-900">· Active</span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-ink truncate">{entry.projectTitle}</p>
                      <p className="mt-0.5 text-[11px] text-zinc-500 line-clamp-2">
                        {entry.inputText}
                      </p>
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-zinc-400">
                        <Clock className="h-2.5 w-2.5" />
                        {formatTime(entry.savedAt)} · {stats?.confirmed_count || 0}C / {stats?.unclear_count || 0}U / {stats?.missing_count || 0}M
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.request_id)}
                      aria-label={`Delete ${entry.projectTitle} from history`}
                      className="shrink-0 rounded-lg p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-line px-4 py-3 bg-[#FCFCFA] flex justify-between items-center">
            <span className="text-[11px] text-zinc-500">{items.length} saved (max 8)</span>
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-rose-700 hover:underline"
            >
              Clear history
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
