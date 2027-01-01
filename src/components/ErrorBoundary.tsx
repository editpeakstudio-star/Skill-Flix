import React from 'react';
import { isChunkLoadError } from '../lib/lazyWithRetry';

interface State {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '', isChunkError: false };

  static getDerivedStateFromError(error: Error): State {
    const chunkErr = isChunkLoadError(error);
    return {
      hasError: true,
      isChunkError: chunkErr,
      errorMessage: chunkErr
        ? 'A newer version or page module failed to load. Click Reload Application to refresh cleanly.'
        : error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  handleReload = () => {
    try {
      window.sessionStorage.removeItem('sf_chunk_reload_at');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F2FF] px-6 text-center text-[#0E0A1F]">
          <div className="max-w-md space-y-4 rounded-3xl border border-purple-200 bg-white p-8 shadow-card-soft">
            <h1 className="font-display text-2xl font-bold text-[#0E0A1F]">
              {this.state.isChunkError ? 'Page update required' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-slate-600 break-words">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-full bg-brand-gradient px-6 py-2.5 text-sm font-semibold text-white shadow-violet-glow"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
