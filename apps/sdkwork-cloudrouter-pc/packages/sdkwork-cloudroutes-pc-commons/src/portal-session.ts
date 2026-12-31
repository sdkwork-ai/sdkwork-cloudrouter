import { readApiRecord } from './api-result.ts';
import {
  clearStoredAppSessionToken,
  isStoredAppSessionIdentityCurrent,
  loadStoredAppSessionToken,
  readStoredAppSessionIdentity,
  shouldRefreshStoredAppSession,
  storeAppSessionFromResult,
} from './app-session-token.ts';
import { resetCloudRouterIamRuntime } from './iam-runtime-reset.ts';
import {
  getSdkworkAppbaseAppSdkClient,
  isCloudRouterSdkSessionAuthError,
  resetCloudRouterSdkClients,
} from './entry-sdk-clients.ts';
import { hasPortalAdminSurfaceAccess, readPortalPermissionScope } from './portal-permission-scope.ts';

export type PortalAdminAccessState = 'anonymous' | 'checking' | 'allowed' | 'forbidden' | 'error';

export interface PortalSessionResponse extends Record<string, unknown> {
  accessToken: string;
  authToken: string;
  refreshToken?: string;
}

let currentSessionPromise: Promise<PortalSessionResponse | null> | null = null;

export async function fetchCurrentPortalSession(): Promise<PortalSessionResponse | null> {
  if (!currentSessionPromise) {
    const requestIdentity = readStoredAppSessionIdentity();
    currentSessionPromise = getSdkworkAppbaseAppSdkClient()
      .auth.sessions.current.retrieve()
      .then((result) => applyCurrentPortalSessionResult(result, requestIdentity))
      .catch((error) => {
        if (isPortalSessionAuthError(error)) {
          if (!isStoredAppSessionIdentityCurrent(requestIdentity)) {
            // Another tab/login replaced the session while this request was in
            // flight; the 401 belongs to the superseded pair.
            throw error;
          }
          clearPortalSessionState();
          return null;
        }
        throw error;
      })
      .finally(() => {
        currentSessionPromise = null;
      });
  }
  return currentSessionPromise;
}

let currentRefreshPromise: Promise<PortalSessionResponse | null> | null = null;

// Proactively refresh the session when the access token is within the refresh
// threshold. Uses the stored refresh token via the appbase SDK. Falls back to
// clearing the session on auth errors so the existing 401 boundary redirects.
export async function refreshPortalSessionIfNeeded(): Promise<PortalSessionResponse | null> {
  if (!shouldRefreshStoredAppSession()) {
    return readStoredPortalSession();
  }
  if (currentRefreshPromise) {
    return currentRefreshPromise;
  }
  const stored = loadStoredAppSessionToken();
  if (!stored?.refreshToken) {
    // Without a refresh token the best available action is re-reading the
    // current session (which also refreshes RBAC scopes server-side).
    return fetchCurrentPortalSession();
  }
  const requestIdentity = readStoredAppSessionIdentity();
  currentRefreshPromise = getSdkworkAppbaseAppSdkClient()
    .auth.sessions.refresh({ refreshToken: stored.refreshToken })
    .then((result) => applyCurrentPortalSessionResult(result, requestIdentity))
    .catch((error) => {
      if (isPortalSessionAuthError(error)) {
        if (!isStoredAppSessionIdentityCurrent(requestIdentity)) {
          throw error;
        }
        clearPortalSessionState();
        return null;
      }
      throw error;
    })
    .finally(() => {
      currentRefreshPromise = null;
    });
  return currentRefreshPromise;
}

function readStoredPortalSession(): PortalSessionResponse | null {
  const token = loadStoredAppSessionToken();
  if (!token) {
    return null;
  }
  return {
    accessToken: token.accessToken,
    authToken: token.authToken,
    ...(token.refreshToken ? { refreshToken: token.refreshToken } : {}),
  };
}

function applyCurrentPortalSessionResult(
  result: unknown,
  requestIdentity: string | undefined,
): PortalSessionResponse | null {
  const session = readCurrentPortalSession(result);
  if (session) {
    if (!isStoredAppSessionIdentityCurrent(requestIdentity)) {
      // A newer session is already stored (another tab logged in); never let
      // this older response overwrite it.
      return readStoredPortalSession();
    }
    storeAppSessionFromResult(result);
    resetCloudRouterSdkClients();
    return session;
  }

  if (isStoredAppSessionIdentityCurrent(requestIdentity)) {
    clearPortalSessionState();
    return null;
  }
  return readStoredPortalSession();
}

export async function revokeCurrentPortalSession(): Promise<void> {
  try {
    await getSdkworkAppbaseAppSdkClient().auth.sessions.current.delete();
  } catch (error) {
    if (!isPortalSessionAuthError(error)) {
      throw error;
    }
  } finally {
    clearPortalSessionState();
  }
}

export async function verifyCurrentPortalAdminAccess(): Promise<PortalAdminAccessState> {
  const requestIdentity = readStoredAppSessionIdentity();
  try {
    // One current-session read refreshes the signed-in operator's RBAC scope
    // server-side. Only refresh the token pair when the stored expiry is near.
    let session = await fetchCurrentPortalSession();
    if (session && shouldRefreshStoredAppSession()) {
      session = await refreshPortalSessionIfNeeded();
    }
    if (!session) {
      return 'anonymous';
    }

    return hasPortalAdminSurfaceAccess(readPortalPermissionScope()) ? 'allowed' : 'forbidden';
  } catch (error) {
    if (isPortalSessionAuthError(error)) {
      if (!isStoredAppSessionIdentityCurrent(requestIdentity)) {
        return 'error';
      }
      clearPortalSessionState();
      return 'anonymous';
    }
    return 'error';
  }
}

export function clearPortalSessionState(): void {
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  resetCloudRouterIamRuntime();
}

function isPortalSessionAuthError(error: unknown): boolean {
  return isCloudRouterSdkSessionAuthError(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readCurrentPortalSession(result: unknown): PortalSessionResponse | null {
  const session = readApiRecord(result);
  return isPortalSessionResponse(session) ? session : null;
}

function isPortalSessionResponse(value: unknown): value is PortalSessionResponse {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.accessToken === 'string'
    && value.accessToken.trim().length > 0
    && typeof value.authToken === 'string'
    && value.authToken.trim().length > 0
  );
}
