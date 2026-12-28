import type { ConsoleSessionSnapshot } from '@sdkwork/cloudrouter-contracts';

const ACCESS_TOKEN_KEY = 'sdkwork.cloudrouter.h5.accessToken';
const AUTH_TOKEN_KEY = 'sdkwork.cloudrouter.h5.authToken';
const SUBJECT_KEY = 'sdkwork.cloudrouter.h5.subject';
const EXPIRES_AT_KEY = 'sdkwork.cloudrouter.h5.expiresAt';

/**
 * H5 session snapshot plus the server-issued expiry instant.
 *
 * `ConsoleSessionSnapshot` is shared across client roots and cannot grow an
 * H5-only field; the local adapter keeps the expiry alongside the dual tokens
 * so an expired session is never restored as authenticated.
 */
export interface CloudRouterH5SessionSnapshot extends ConsoleSessionSnapshot {
  readonly expiresAt?: number | null;
}

function readStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function normalizeToken(value: string | null | undefined): string | null {
  const token = typeof value === 'string' ? value.trim() : '';
  return token || null;
}

/**
 * Normalize a server `expiresAt` value to epoch milliseconds.
 *
 * IAM returns ISO-8601 strings or numeric strings; the previous PC adapter
 * accepts the same shapes. An unusable value is ignored instead of expiring a
 * live session on a parse quirk.
 */
export function normalizeCloudRouterSessionExpiresAt(
  value: number | string | null | undefined,
): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    // A small numeric value is epoch seconds; Date.now() is milliseconds.
    return value < 1_000_000_000_000 ? value * 1000 : value;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?$/u.test(trimmed)) {
    return normalizeCloudRouterSessionExpiresAt(Number(trimmed));
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function readStoredExpiresAt(storage: Storage): number | null {
  return normalizeCloudRouterSessionExpiresAt(storage.getItem(EXPIRES_AT_KEY));
}

function emptySession(): CloudRouterH5SessionSnapshot {
  return {
    authenticated: false,
    accessToken: null,
    authToken: null,
    tenantId: null,
    organizationId: null,
    subject: null,
    expiresAt: null,
  };
}

export function readCloudRouterSession(): CloudRouterH5SessionSnapshot {
  const storage = readStorage();
  if (!storage) {
    return emptySession();
  }
  const accessToken = normalizeToken(storage.getItem(ACCESS_TOKEN_KEY));
  const authToken = normalizeToken(storage.getItem(AUTH_TOKEN_KEY));
  const expiresAt = readStoredExpiresAt(storage);
  const expired = expiresAt !== null && Date.now() >= expiresAt;
  // A dual-token session is authenticated only when both tokens are present
  // and the server-issued expiry has not elapsed. Leaving a partial or expired
  // token behind is what made a stale Access-Token shadow the injected
  // credential-entry bootstrap token and fail with 40103.
  if (!accessToken || !authToken || expired) {
    if (
      accessToken
      || authToken
      || storage.getItem(SUBJECT_KEY)
      || storage.getItem(EXPIRES_AT_KEY)
    ) {
      clearCloudRouterSession();
    }
    return emptySession();
  }
  // Tenant context has no H5 resolution path yet: the demo default ('100001') was
  // removed, so the snapshot reports `null` until tenant resolution is wired. The
  // correct source is the server-issued session token (its `context.tenantId` or
  // the access-token `tenant_id` claim, as the PC root resolves in
  // `resolveStoredPortalTenantId`). Nothing on the request path consumes these
  // fields: identity projection headers are forbidden on the wire
  // (API_SPEC §10.2), and the generated app SDK strips them defensively.
  return {
    authenticated: true,
    accessToken,
    authToken,
    tenantId: null,
    organizationId: null,
    subject: storage.getItem(SUBJECT_KEY) ?? null,
    expiresAt,
  };
}

export function writeCloudRouterSession(session: CloudRouterH5SessionSnapshot): void {
  const storage = readStorage();
  if (!storage) return;
  const accessToken = normalizeToken(session.accessToken);
  const authToken = normalizeToken(session.authToken);
  if (accessToken && authToken) {
    storage.setItem(ACCESS_TOKEN_KEY, accessToken);
    storage.setItem(AUTH_TOKEN_KEY, authToken);
    const expiresAt = normalizeCloudRouterSessionExpiresAt(session.expiresAt);
    if (expiresAt !== null) storage.setItem(EXPIRES_AT_KEY, String(expiresAt));
    else storage.removeItem(EXPIRES_AT_KEY);
  } else {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(AUTH_TOKEN_KEY);
    storage.removeItem(EXPIRES_AT_KEY);
  }
  if (session.subject) storage.setItem(SUBJECT_KEY, session.subject);
  else storage.removeItem(SUBJECT_KEY);
}

export function clearCloudRouterSession(): void {
  const storage = readStorage();
  if (!storage) return;
  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(AUTH_TOKEN_KEY);
  storage.removeItem(SUBJECT_KEY);
  storage.removeItem(EXPIRES_AT_KEY);
}
