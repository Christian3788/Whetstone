import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'An unexpected error occurred.';
    let readable = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
      }
    } catch {
      // keep raw message
    }
    const isQuotaError = readable.toLowerCase().includes('quota exceeded');
    return {
      hasError: true,
      errorMessage: readable,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error) {
    console.error('Whetstone ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F9] text-[#111318] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E5EB] rounded-lg p-8">
            <p className="text-xs font-mono text-[#C81E3A] mb-2">Workspace interrupted</p>
            <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#111318] mb-3">
              Something broke while syncing your record.
            </h1>
            <p className="text-sm text-[#5B6270] leading-relaxed mb-4">
              {this.state.isQuotaError
                ? 'Your Firestore free-tier daily quota was reached. Quotas reset at midnight Pacific time.'
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#111318] text-white rounded-md hover:bg-[#232730] transition-colors cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
