import { AlertTriangle, RotateCw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { Button } from './ui/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches a render error anywhere below it and shows a recovery screen instead
 * of a blank page. React has no hook for this, so it stays a class component.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Reporting hook: a crash reporter gets wired in here.
    console.error('[ui] render failed', error, info.componentStack);
  }

  private reset = (): void => {
    this.setState({ error: null });
  };

  private reload = (): void => {
    window.location.reload();
  };

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-50 px-4 py-16">
        <div className="card w-full max-w-md p-6 text-center sm:p-8" role="alert">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>

          <h1 className="mt-5 text-xl font-semibold text-slate-900">Something went wrong</h1>
          <p className="mt-2 text-sm text-slate-600">
            This page stopped working. Your data is safe. Reload the page to carry on.
          </p>

          <code className="mt-4 block max-h-24 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs break-words text-slate-500">
            {error.message || 'Unknown error'}
          </code>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={this.reload}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Reload the page
            </Button>
            <Button variant="secondary" onClick={this.reset}>
              Try again
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
