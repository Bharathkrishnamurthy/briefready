import React from 'react';
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected UI error occurred.',
    };
  }

  componentDidCatch(error, info) {
    // Log cleanly for debugging without crashing the entire tab
    console.error('BriefReady ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('briefready_workspace_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F6F6F3] flex items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-sm space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-zinc-900">Something went wrong</h1>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                BriefReady caught an unexpected rendering error so you don&rsquo;t lose access to the app.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-[#FAF9F6] px-3 py-2 font-mono text-[11px] text-zinc-700 break-words">
            {this.state.message}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Page
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Saved Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }
}
