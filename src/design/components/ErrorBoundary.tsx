import { Component, type ErrorInfo, type ReactNode } from 'react';

import { reporter } from '@/lib/reporting';

import { ErrorState } from './ErrorState';

type Props = { children: ReactNode };
type State = { error: Error | null };

/** Last-resort boundary so a render error shows a recoverable screen, not a blank one. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    reporter.captureException(error, { componentStack: info.componentStack ?? undefined });
  }

  private reset = () => this.setState({ error: null });

  override render() {
    if (this.state.error) {
      return (
        <ErrorState error={this.state.error} onRetry={this.reset} title="The app hit a problem" />
      );
    }
    return this.props.children;
  }
}
