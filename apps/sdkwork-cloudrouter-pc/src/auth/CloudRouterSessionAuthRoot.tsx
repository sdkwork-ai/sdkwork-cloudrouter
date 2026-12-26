import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  buildSdkworkLoginRedirectFromLocation,
  isSdkworkAuthRoutePath,
  normalizeSdkworkAuthLoginBasePath,
} from '@sdkwork/auth-runtime-pc-react/sessionAuthRedirect';

const SESSION_AUTH_UNAUTHORIZED_EVENT = 'sdkwork:session-auth-unauthorized';
const AUTH_LOGIN_PATH = '/auth/login';

interface SessionAuthUnauthorizedDetail {
  message?: string;
  path?: string;
}

/**
 * Lightweight root provider for the portal's browser session-auth redirects.
 *
 * The shared `@sdkwork/auth-pc-react` root also statically imports the full
 * login-modal/authentication page bundle. Cloud Router mounts that root
 * without a controller, so the modal never opens: an unauthorized response
 * always redirects to `/auth/login`. Keeping only that redirect listener here
 * prevents the whole auth page bundle from loading on the home page.
 */
export function SdkworkSessionAuthBrowserRoot({
  children,
}: {
  copy?: Partial<{ close: string }>;
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTargetRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isSdkworkAuthRoutePath(location.pathname, normalizeSdkworkAuthLoginBasePath(AUTH_LOGIN_PATH))) {
      redirectTargetRef.current = null;
    }
  }, [location.pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleUnauthorized = (event: Event) => {
      const detail = (event as CustomEvent<SessionAuthUnauthorizedDetail>).detail;
      if (!detail) {
        return;
      }
      const authRoute = isSdkworkAuthRoutePath(
        location.pathname,
        normalizeSdkworkAuthLoginBasePath(AUTH_LOGIN_PATH),
      );
      if (authRoute) {
        return;
      }
      const redirectTo = buildSdkworkLoginRedirectFromLocation(AUTH_LOGIN_PATH, location);
      if (redirectTargetRef.current === redirectTo) {
        return;
      }
      redirectTargetRef.current = redirectTo;
      navigate(redirectTo, { replace: true });
    };
    window.addEventListener(SESSION_AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(SESSION_AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [location, navigate]);

  return children;
}
