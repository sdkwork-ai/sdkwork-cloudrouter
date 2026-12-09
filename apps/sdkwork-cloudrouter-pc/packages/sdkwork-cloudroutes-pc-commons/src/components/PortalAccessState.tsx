import { useCallback, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Home, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';

import { useSiteBranding } from '../siteBranding.ts';
import { revokeAppSession } from '../sessionService.ts';
import { BrandMark } from './BrandMark.tsx';

/**
 * Portal access-state screens.
 *
 * Both the admin session gate (`RequireAdminSession`) and the in-shell route
 * permission guard render the same dead end when the caller may not open a page.
 * A page that only states "no permission" leaves the visitor stranded — there is
 * no navigation left because the sidebar is not rendered for them — so every
 * panel here closes the loop with at least one real action.
 *
 * The panels receive their title and description as props: the owner of the
 * denial (the admin session gate or the route permission guard) decides the
 * copy, and this module owns only the presentation and the two recovery
 * actions, which are the same everywhere (go home, sign out).
 */

/** Where the panel is mounted: the whole viewport, or a shell content area. */
export type PortalAccessPanelLayout = 'page' | 'inline';

const PAGE_LAYOUT_CLASS =
  'flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 py-12 sm:px-6 sm:py-16 dark:bg-[#0a0a0a]';
const INLINE_LAYOUT_CLASS = 'flex min-h-full items-center justify-center px-4 py-12 sm:px-6 sm:py-16';

const PRIMARY_ACTION_CLASS =
  'inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-lobster-500 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-lobster-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lobster-500 active:bg-lobster-700 disabled:cursor-wait disabled:opacity-60 sm:w-auto';

const SECONDARY_ACTION_CLASS =
  'inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lobster-500 disabled:cursor-wait disabled:opacity-60 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 sm:w-auto';

const BADGE_TONE_CLASS: Record<'forbidden' | 'error', string> = {
  forbidden:
    'bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  error:
    'bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200/80 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/25',
};

const BADGE_ICON: Record<'forbidden' | 'error', ReactNode> = {
  forbidden: <ShieldAlert aria-hidden="true" className="h-7 w-7" />,
  error: <AlertTriangle aria-hidden="true" className="h-7 w-7" />,
};

interface AccessPanelFrameProps {
  layout: PortalAccessPanelLayout;
  tone: 'forbidden' | 'error';
  title: string;
  description: string;
  children?: ReactNode;
}

function AccessPanelFrame({ layout, tone, title, description, children }: AccessPanelFrameProps) {
  const titleId = useId();
  const siteBranding = useSiteBranding();

  return (
    <div
      className={layout === 'page' ? PAGE_LAYOUT_CLASS : INLINE_LAYOUT_CLASS}
      data-portal-access-panel={layout}
    >
      <div className="w-full max-w-md">
        {layout === 'page' ? (
          <div className="mb-6 flex items-center justify-center gap-2.5">
            <BrandMark branding={siteBranding} size="md" />
            <span className="text-sm font-semibold tracking-tight text-slate-700 dark:text-slate-200">
              {siteBranding.siteName}
            </span>
          </div>
        ) : null}
        <div
          className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-6 py-9 text-center shadow-[0_24px_48px_-32px_rgba(15,23,42,0.45)] sm:px-8 sm:py-10 dark:border-white/10 dark:bg-[#17191f]"
          role="alert"
          aria-labelledby={titleId}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-28 h-52 bg-gradient-to-b from-lobster-500/10 to-transparent"
          />
          <span
            className={`relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${BADGE_TONE_CLASS[tone]}`}
          >
            {BADGE_ICON[tone]}
          </span>
          <h1
            className="relative mt-5 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl dark:text-white"
            id={titleId}
          >
            {title}
          </h1>
          <p className="relative mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
            {description}
          </p>
          {children ? <div className="relative mt-8">{children}</div> : null}
        </div>
      </div>
    </div>
  );
}

export interface PortalAccessDeniedPanelProps {
  /** Copy that names the denial, supplied by the guard that owns the decision. */
  title: string;
  /** Copy that explains what the visitor can do about it. */
  description: string;
  /** `page` fills the viewport; `inline` fills the shell content area. */
  layout?: PortalAccessPanelLayout;
}

/**
 * Dead-end screen for a caller who may not open the requested admin page.
 *
 * Two actions close the loop, in decreasing cost for the visitor: return to the
 * portal home, or end the session so another account can sign in. The sign-out
 * action mirrors the admin sidebar: revoke best effort, always clear the local
 * session, then leave the admin surface.
 */
export function PortalAccessDeniedPanel({
  title,
  description,
  layout = 'inline',
}: PortalAccessDeniedPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleBackHome = useCallback(() => {
    navigate('/');
  }, [navigate]);

  const handleSignOut = useCallback(async () => {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    try {
      await revokeAppSession();
    } finally {
      navigate('/', { replace: true });
    }
  }, [isSigningOut, navigate]);

  return (
    <AccessPanelFrame description={description} layout={layout} title={title} tone="forbidden">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
        <button className={PRIMARY_ACTION_CLASS} onClick={handleBackHome} type="button">
          <Home aria-hidden="true" className="h-4 w-4" />
          {t('shared.auth.adminAccess.backHome', 'Back to home')}
        </button>
        <button
          aria-busy={isSigningOut}
          className={SECONDARY_ACTION_CLASS}
          disabled={isSigningOut}
          onClick={() => void handleSignOut()}
          type="button"
        >
          {isSigningOut ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut aria-hidden="true" className="h-4 w-4" />
          )}
          {t('shared.auth.adminAccess.signOut', 'Sign out')}
        </button>
      </div>
    </AccessPanelFrame>
  );
}

export interface PortalAccessVerifyErrorPanelProps {
  /** Copy that names the failure, supplied by the guard that owns the check. */
  title: string;
  /** Copy that explains the retry path. */
  description: string;
  /** Re-runs the failed admin access check. */
  onRetry: () => void;
  /** Overrides the retry button label; defaults to the shared retry copy. */
  retryLabel?: string;
  layout?: PortalAccessPanelLayout;
}

/**
 * Failure screen for a caller whose admin access could not be verified.
 *
 * Unlike a permission denial this check may fail for a transient reason (an
 * unreachable permission API), so the panel offers a retry instead of sending
 * the visitor home before they ever saw the page.
 */
export function PortalAccessVerifyErrorPanel({
  title,
  description,
  onRetry,
  retryLabel,
  layout = 'page',
}: PortalAccessVerifyErrorPanelProps) {
  const { t } = useTranslation();

  return (
    <AccessPanelFrame description={description} layout={layout} title={title} tone="error">
      <button className={`${PRIMARY_ACTION_CLASS} sm:mx-auto`} onClick={onRetry} type="button">
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        {retryLabel ?? t('common.retry', 'Retry')}
      </button>
    </AccessPanelFrame>
  );
}
