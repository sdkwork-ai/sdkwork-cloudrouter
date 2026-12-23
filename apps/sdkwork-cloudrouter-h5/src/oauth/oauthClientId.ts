import { APP_AUTHORIZE_PATHS } from './appAuthorizeEntry.js';

const OAUTH_CLIENT_ID_STORAGE_KEY = 'sdkwork.cloudrouter.oauth.clientId';

/** Whether the H5 page is part of the hosted OAuth authorization flow. */
export function isCloudRouterH5OAuthPath(pathname: string): boolean {
  return APP_AUTHORIZE_PATHS.includes(pathname) || pathname.startsWith('/oauth/');
}

/**
 * Resolves the relying party whose login-verification policy the current H5
 * authorization page must follow.
 *
 * The provider callback URL carries only the pending authorization state id, so
 * the tab remembers the client id seen on the authorize/login URL. The value is
 * only reused on OAuth routes and never on the console's own sign-in surface.
 */
export function resolveCloudRouterH5OAuthClientId(input?: {
  readonly pathname?: string;
  readonly search?: string;
}): string | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const pathname = input?.pathname ?? window.location.pathname;
  const search = input?.search ?? window.location.search;
  if (!isCloudRouterH5OAuthPath(pathname)) {
    return undefined;
  }
  const fromSearch = new URLSearchParams(search).get('client_id')?.trim();
  if (fromSearch) {
    try {
      window.sessionStorage.setItem(OAUTH_CLIENT_ID_STORAGE_KEY, fromSearch);
    } catch {
      // The current route can still use its own query value when storage is blocked.
    }
    return fromSearch;
  }
  try {
    const stored = window.sessionStorage.getItem(OAUTH_CLIENT_ID_STORAGE_KEY)?.trim();
    return stored || undefined;
  } catch {
    return undefined;
  }
}

export { OAUTH_CLIENT_ID_STORAGE_KEY };
