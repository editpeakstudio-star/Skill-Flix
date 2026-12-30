import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F2FF] px-6 text-center text-[#0E0A1F]">
          <div className="max-w-md space-y-4 rounded-3xl border border-purple-200 bg-white p-8 shadow-card-soft">
            <h1 className="font-display text-2xl font-bold text-[#0E0A1F]">Something went wrong</h1>
            <p className="text-sm text-slate-600 break-words">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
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
