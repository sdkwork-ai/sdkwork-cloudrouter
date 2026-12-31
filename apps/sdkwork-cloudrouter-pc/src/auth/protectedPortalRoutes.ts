import { Fragment, createElement, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router-dom';
import {
  PortalAccessDeniedPanel,
  PortalAccessVerifyErrorPanel,
} from '@sdkwork/cloudroutes-pc-commons/components/PortalAccessState';
import {
  buildPortalAuthLoginRedirect,
  hasPortalAdminSurfaceAccess,
  isPortalAuthRoute,
  isPortalSignOutPath,
  isProtectedPortalPath,
  PROTECTED_PORTAL_ROUTE_PREFIXES,
  readPortalPermissionScope,
  resolvePortalAuthenticatedAuthRouteRedirect,
  subscribePortalSessionChange,
  verifyCurrentPortalAdminAccess,
  type PortalAdminAccessState,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

import { usePortalIamSession } from './usePortalIamSession.ts';

export { PROTECTED_PORTAL_ROUTE_PREFIXES, isPortalSignOutPath, isProtectedPortalPath };

export interface ProtectedPortalLocationLike {
  hash?: string;
  pathname: string;
  search?: string;
}

export type ProtectedPortalAccessDecision =
  | { allowed: true }
  | { allowed: false; reason: 'login-required'; redirectTo: string };

export function buildProtectedPortalLoginRedirect(location: ProtectedPortalLocationLike): string {
  return buildPortalAuthLoginRedirect(location);
}

export function resolveProtectedPortalAccess({
  hasSession,
  location,
}: {
  hasSession: boolean;
  location: ProtectedPortalLocationLike;
}): ProtectedPortalAccessDecision {
  if (!isProtectedPortalPath(location.pathname) || hasSession) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: 'login-required',
    redirectTo: buildProtectedPortalLoginRedirect(location),
  };
}

export function PortalAuthenticatedAuthRouteGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isAuthenticated = usePortalIamSession();

  // The guard owns the account surface only. An authenticated visitor who
  // revisits a login/registration page goes to the authenticated home; the
  // hosted sign-out page is the exception in the other direction, because only
  // a signed-in visitor can end the session and redirecting them home would
  // make sign-out unreachable. OAuth flows (`/oauth/*`) never reach this
  // guard, so they need no exemption.
  if (
    isAuthenticated
    && isPortalAuthRoute(location.pathname)
    && !isPortalSignOutPath(location.pathname)
  ) {
    return createElement(Navigate, {
      replace: true,
      to: resolvePortalAuthenticatedAuthRouteRedirect({ location }),
    });
  }

  return createElement(Fragment, null, children);
}

export function RequirePortalSession({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isAuthenticated = usePortalIamSession();
  const decision = resolveProtectedPortalAccess({
    hasSession: isAuthenticated,
    location,
  });

  if ('redirectTo' in decision) {
    return createElement(Navigate, { replace: true, to: decision.redirectTo });
  }

  return createElement(Fragment, null, children);
}

export function RequireAdminSession({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { t } = useTranslation();
  const isAuthenticated = usePortalIamSession();
  const [adminAccessState, setAdminAccessState] = useState<PortalAdminAccessState>('checking');
  // A failed verification is retryable: the permission API may be briefly
  // unreachable, and the visitor must not lose the page because of it.
  const [adminAccessCheckAttempt, setAdminAccessCheckAttempt] = useState(0);
  const loginDecision = resolveProtectedPortalAccess({
    hasSession: isAuthenticated,
    location,
  });

  useEffect(() => {
    let active = true;
    setAdminAccessState('checking');
    verifyCurrentPortalAdminAccess()
      .then((state) => {
        if (active) {
          setAdminAccessState(state);
        }
      })
      .catch(() => {
        if (active) {
          setAdminAccessState('error');
        }
      });
    return () => {
      active = false;
    };
  }, [adminAccessCheckAttempt]);

  // The verification above runs once per admin shell mount instead of once per
  // route change: route navigation must not unmount the shell, replay the
  // session request, or blank the page behind a full-screen spinner. Later
  // session changes (another tab, permission refresh, sign-out) update the
  // decision synchronously from the stored server-projected scope.
  useEffect(() => {
    const syncAdminAccess = () => {
      setAdminAccessState((current) => {
        if (current === 'checking' || current === 'error') {
          return current;
        }
        const scope = readPortalPermissionScope();
        if (hasPortalAdminSurfaceAccess(scope)) {
          return 'allowed';
        }
        return scope.length === 0 && current === 'anonymous' ? 'anonymous' : 'forbidden';
      });
    };
    return subscribePortalSessionChange(syncAdminAccess);
  }, []);

  if ('redirectTo' in loginDecision) {
    return createElement(Navigate, { replace: true, to: loginDecision.redirectTo });
  }

  if (adminAccessState === 'checking') {
    return createElement(
      'div',
      {
        className:
          'flex min-h-[100dvh] items-center justify-center gap-3 bg-slate-50 px-6 text-sm font-medium text-slate-600 dark:bg-[#0a0a0a] dark:text-slate-300',
        role: 'status',
      },
      createElement('span', {
        'aria-hidden': 'true',
        className:
          'h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent dark:border-slate-600 dark:border-t-transparent',
      }),
      t('shared.auth.adminAccess.checking'),
    );
  }

  if (adminAccessState === 'anonymous') {
    return createElement(Navigate, {
      replace: true,
      to: buildProtectedPortalLoginRedirect(location),
    });
  }

  if (adminAccessState === 'forbidden') {
    return createElement(
      PortalAccessDeniedPanel,
      {
        description: t('shared.auth.adminAccess.forbiddenDescription'),
        layout: 'page',
        title: t('shared.auth.adminAccess.forbiddenTitle'),
      },
    );
  }

  if (adminAccessState === 'error') {
    return createElement(
      PortalAccessVerifyErrorPanel,
      {
        description: t('shared.auth.adminAccess.verifyErrorDescription'),
        layout: 'page',
        onRetry: () => setAdminAccessCheckAttempt((attempt) => attempt + 1),
        title: t('shared.auth.adminAccess.verifyError'),
      },
    );
  }

  return createElement(Fragment, null, children);
}
