import { getStoredAppSessionAccessToken, resolveStoredPortalTenantId } from './app-session-token.ts';

function normalizeBearerToken(value?: string): string {
  const normalized = (value ?? '').trim();
  if (!normalized) {
    return '';
  }

  return normalized.replace(/^Bearer\s+/i, '').trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseJwtPayload(token: string): Record<string, unknown> | undefined {
  const normalizedToken = normalizeBearerToken(token);
  const parts = normalizedToken.split('.');
  if (parts.length < 2) {
    return undefined;
  }
  const payload = parts[1];
  if (!payload) {
    return undefined;
  }

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4 || 4)) % 4),
      '=',
    );
    const json = atob(padded);
    const parsed = JSON.parse(json) as unknown;
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function readJwtClaimString(
  claims: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const key of keys) {
    const value = String(claims[key] ?? '').trim();
    if (value) {
      return value;
    }
  }

  return undefined;
}

export function resolveSessionAccessTokenClaim(
  ...keys: string[]
): string | undefined {
  const accessToken = getStoredAppSessionAccessToken();
  if (!accessToken) {
    return undefined;
  }

  const claims = parseJwtPayload(accessToken);
  if (!claims) {
    return undefined;
  }

  return readJwtClaimString(claims, ...keys);
}

/**
 * Optional tenant scope projected by the signed-in session.
 *
 * Returns `undefined` when the session carries no server-projected tenant. It
 * never throws: tenant scope is not a precondition the client may enforce.
 *
 * `API_SPEC.md` §10 makes the verified `access_token` the only tenant
 * authority, and a dual-token request is authenticated by `Authorization` and
 * `Access-Token` alone. Throwing here aborted the request before it was sent —
 * the symptom was a Playground generation that never reached the gateway, so
 * neither the account group nor the mock account could take effect. A missing
 * projection must degrade to "send the credential and let the server resolve
 * scope", never to a client-side failure.
 */
export function resolveSessionTenantId(): string | undefined {
  return resolveStoredPortalTenantId();
}
