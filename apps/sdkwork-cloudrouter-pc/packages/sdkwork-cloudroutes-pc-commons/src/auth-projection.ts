const AUTH_PROJECTION_QUERY_KEYS = new Set([
  'tenantId',
  'tenant_id',
  'userId',
  'user_id',
  'appId',
  'app_id',
  'organizationId',
  'organization_id',
  'operatorId',
  'operator_id',
  'subjectType',
  'subject_type',
  'subjectId',
  'subject_id',
  'sessionId',
  'session_id',
]);

const EMPTY_SELECTOR_KEY_SET: ReadonlySet<string> = new Set();

function normalizeSelectorKey(key: string): string {
  return key.replace(/[_-]/g, '').toLowerCase();
}

const NORMALIZED_AUTH_PROJECTION_QUERY_KEYS: ReadonlySet<string> = new Set(
  [...AUTH_PROJECTION_QUERY_KEYS].map(normalizeSelectorKey),
);

const LOGIN_CONTEXT_SELECTION_PATH = '/app/v3/api/auth/sessions/login_context_selection';
const TEAM_SEAT_TARGET_USER_PATHS: ReadonlySet<string> = new Set([
  '/app/v3/api/memberships/team/seats',
  '/app/v3/api/memberships/team/seats/login',
  '/app/v3/api/memberships/team/seat_blacklist',
]);
const TEAM_SUBSCRIPTION_BIND_PATH = '/app/v3/api/memberships/team/subscription/bind';
const PUBLIC_APP_RUNTIME_PATH = '/app/v3/api/system/app/runtime';

const ORGANIZATION_SELECTOR_KEYS: ReadonlySet<string> = new Set(['organizationid']);
const USER_SELECTOR_KEYS: ReadonlySet<string> = new Set(['userid']);
const APP_SELECTOR_KEYS: ReadonlySet<string> = new Set(['appid']);

function normalizeProjectionPath(path: string): string {
  const withoutQuery = path.split('?')[0] ?? '';
  const pathname = withoutQuery.replace(/^https?:\/\/[^/]+/i, '');
  return pathname.toLowerCase().replace(/\/+$/g, '');
}

/**
 * Server-approved target selectors carried in request bodies on app surfaces.
 *
 * The Web Framework rejects ambient identity context selectors, but its API
 * contracts declare a few resource-target fields that are authorized by the
 * route itself: the organization chosen for a login continuation, the member
 * targeted by a team-seat command, and the organization targeted when binding a
 * team subscription. The SDK projection wrapper must keep those fields or it
 * silently turns a valid command into a missing-field rejection.
 */
export function allowedAuthProjectionBodySelectorKeysForPath(
  path: string,
): ReadonlySet<string> {
  const normalizedPath = normalizeProjectionPath(path);
  if (normalizedPath === LOGIN_CONTEXT_SELECTION_PATH) {
    return ORGANIZATION_SELECTOR_KEYS;
  }
  if (TEAM_SEAT_TARGET_USER_PATHS.has(normalizedPath)) {
    return USER_SELECTOR_KEYS;
  }
  if (normalizedPath === TEAM_SUBSCRIPTION_BIND_PATH) {
    return ORGANIZATION_SELECTOR_KEYS;
  }
  return EMPTY_SELECTOR_KEY_SET;
}

/**
 * Server-approved target selectors carried in query strings on app surfaces.
 *
 * The anonymous application-runtime document declares `app_id` as a public
 * resource selector; every other context selector on that route stays stripped.
 */
export function allowedAuthProjectionQuerySelectorKeysForPath(
  path: string,
): ReadonlySet<string> {
  return normalizeProjectionPath(path) === PUBLIC_APP_RUNTIME_PATH
    ? APP_SELECTOR_KEYS
    : EMPTY_SELECTOR_KEY_SET;
}

// Canonical `x-sdkwork-*` identity projection headers (API_SPEC §10.2) plus the
// legacy `X-Tenant-Id`/`X-Platform`/`X-User-Id` family emitted by old
// `@sdkwork/sdk-common` builds. Web Framework surface classification rejects
// any of these on the wire with 40001; the dual-token credentials are the only
// identity material a client may send. Locale is not identity: it travels
// through the standard `Accept-Language` request header (`I18N_SPEC.md` §4) and
// is intentionally not part of this projection-name set.
const AUTH_PROJECTION_HEADER_NAMES = new Set([
  'x-sdkwork-tenant-id',
  'x-sdkwork-organization-id',
  'x-sdkwork-user-id',
  'x-sdkwork-actor-id',
  'x-sdkwork-actor-kind',
  'x-sdkwork-session-id',
  'x-sdkwork-app-id',
  'x-sdkwork-environment',
  'x-sdkwork-deployment-profile',
  'x-sdkwork-deployment-mode',
  'x-sdkwork-runtime-target',
  'x-sdkwork-auth-level',
  'x-sdkwork-data-scope',
  'x-sdkwork-permission-scope',
  'x-sdkwork-device-id',
  'x-sdkwork-context-signature',
  'x-sdkwork-subject-tenant-id',
  'x-sdkwork-subject-organization-id',
  'x-sdkwork-subject-user-id',
  'x-sdkwork-subject-timestamp',
  'x-sdkwork-subject-signature',
  'x-tenant-id',
  'x-organization-id',
  'x-platform',
  'x-user-id',
]);

// Retired SDKWork protocol request headers (`I18N_SPEC.md` §4). The custom
// locale request header was replaced by the standard `Accept-Language`; the
// transport drops it defensively so a stale caller can never re-introduce it
// on the wire and make the browser take a CORS preflight dependency on a header
// no compliant server is allowed to read.
const RETIRED_PROTOCOL_HEADER_NAMES = new Set(['x-sdkwork-locale']); // i18n-retired-locale-header-allow

export function omitAuthProjectionQuery(
  query?: Record<string, string | number | boolean | undefined>,
  allowedSelectorKeys: ReadonlySet<string> = EMPTY_SELECTOR_KEY_SET,
): Record<string, string | number | boolean | undefined> | undefined {
  if (!query) {
    return undefined;
  }

  const next: Record<string, string | number | boolean | undefined> = {};
  for (const [key, value] of Object.entries(query)) {
    const normalizedKey = normalizeSelectorKey(key);
    if (
      !NORMALIZED_AUTH_PROJECTION_QUERY_KEYS.has(normalizedKey)
      || allowedSelectorKeys.has(normalizedKey)
    ) {
      next[key] = value;
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export function omitAuthProjectionBody(
  body: unknown,
  allowedSelectorKeys: ReadonlySet<string> = EMPTY_SELECTOR_KEY_SET,
): unknown {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return body;
  }

  const record = body as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    const normalizedKey = normalizeSelectorKey(key);
    if (
      !NORMALIZED_AUTH_PROJECTION_QUERY_KEYS.has(normalizedKey)
      || allowedSelectorKeys.has(normalizedKey)
    ) {
      next[key] = value;
    }
  }
  return next;
}

export function omitAuthProjectionHeaders(
  headers?: Record<string, string>,
): Record<string, string> | undefined {
  if (!headers || typeof headers !== 'object') {
    return headers;
  }

  const next: Record<string, string> = {};
  let dropped = false;
  for (const [name, value] of Object.entries(headers)) {
    const normalized = name.toLowerCase();
    if (
      AUTH_PROJECTION_HEADER_NAMES.has(normalized) ||
      RETIRED_PROTOCOL_HEADER_NAMES.has(normalized)
    ) {
      dropped = true;
      continue;
    }
    next[name] = value;
  }
  return dropped ? next : headers;
}
