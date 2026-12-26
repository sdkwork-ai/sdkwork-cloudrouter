import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface PortalErrorBoundaryLabels {
  description: string;
  retry: string;
  title: string;
}

interface PortalErrorBoundaryInnerProps {
  children: ReactNode;
  labels: PortalErrorBoundaryLabels;
}

interface PortalErrorBoundaryState {
  hasError: boolean;
}

class PortalErrorBoundaryInner extends Component<PortalErrorBoundaryInnerProps, PortalErrorBoundaryState> {
  override state: PortalErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PortalErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: unknown, errorInfo: ErrorInfo): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error(error, errorInfo);
    }
  }

  private readonly handleRetry = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    const { description, retry, title } = this.props.labels;
    return (
      <div role="alert" className="flex min-h-[60vh] items-center justify-center px-6 py-16 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">{title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
          >
            {retry}
          </button>
        </div>
      </div>
    );
  }
}

interface PortalErrorBoundaryProps {
  children: ReactNode;
}

export function PortalErrorBoundary({ children }: PortalErrorBoundaryProps) {
  const { t } = useTranslation();

  return (
    <PortalErrorBoundaryInner
      labels={{
        description: t('shared.errorBoundary.description'),
        retry: t('shared.errorBoundary.retry'),
        title: t('shared.errorBoundary.title'),
      }}
    >
      {children}
    </PortalErrorBoundaryInner>
  );
}
