import { readApiRecord } from './api-result.ts';
import { dispatchPortalSessionChange } from './portal-session-events.ts';
import type { PortalIamBridgeSession, PortalSessionAppContext } from './portal-session-types.ts';
import { resolveCloudRouterDeployApplicationId } from './deploy-application-id.ts';

const APP_SESSION_STORAGE_KEY = 'sdkwork.cloudRouter.appSession.v1';
const EXPIRY_SKEW_SECONDS = 30;
const REFRESH_THRESHOLD_SECONDS = 300;
const STORAGE_EVENT_KEY = APP_SESSION_STORAGE_KEY;

export interface StoredAppSessionToken {
  accessToken: string;
  authToken: string;
  context?: PortalSessionAppContext;
  expiresAt?: number;
  refreshToken?: string;
  sessionId?: string;
  storedAt: number;
}

let memoryToken: StoredAppSessionToken | null = null;
let storageLoaded = false;
const storedAppSessionChangeListeners = new Set<() => void>();

export function subscribeStoredAppSessionChange(listener: () => void): () => void {
  storedAppSessionChangeListeners.add(listener);
  return () => {
    storedAppSessionChangeListeners.delete(listener);
  };
}

export function storeAppSessionFromResult(result: unknown): StoredAppSessionToken {
  const previousToken = loadStoredAppSessionToken();
  const data = readAppSessionPayload(result);
  const accessToken = normalizeSessionToken(readString(data, 'accessToken'));
  const authToken = normalizeSessionToken(readString(data, 'authToken'));
  const expiresAt = readOptionalExpiry(data, 'expiresAt');
  const responseRefreshToken = normalizeSessionToken(readString(data, 'refreshToken'));
  const responseSessionId = readString(data, 'sessionId');
  const sameSession =
    Boolean(previousToken) &&
    (!responseSessionId || previousToken?.sessionId === responseSessionId);
  const refreshToken = responseRefreshToken || (sameSession ? previousToken?.refreshToken ?? '' : '');
  const sessionId = responseSessionId || (sameSession ? previousToken?.sessionId ?? '' : '');

  if (!accessToken || !authToken) {
    throw new Error('App session response is missing valid SDKWork IAM token data');
  }

  const context = readPortalSessionContext(data);
  const nextExpiresAt = Number.isFinite(expiresAt) ? expiresAt : undefined;

  if (
    previousToken
    && previousToken.accessToken === accessToken
    && previousToken.authToken === authToken
    && (previousToken.refreshToken ?? '') === refreshToken
    && (previousToken.sessionId ?? '') === sessionId
    && previousToken.expiresAt === nextExpiresAt
    && sessionContextKey(previousToken.context) === sessionContextKey(context)
  ) {
    // The session response repeated the same pair and scope. Re-dispatching
    // here made every admin route check notify every session subscriber and
    // triggered render/fetch cascades without any state change.
    return previousToken;
  }

  const stored: StoredAppSessionToken = {
    accessToken,
    authToken,
    ...(context ? { context } : {}),
    ...(nextExpiresAt !== undefined ? { expiresAt: nextExpiresAt } : {}),
    ...(refreshToken ? { refreshToken } : {}),
    ...(sessionId ? { sessionId } : {}),
    storedAt: currentUnixSeconds(),
  };

  memoryToken = stored;
  storageLoaded = true;
  writeBrowserStorage(stored);
  dispatchPortalSessionChange();
  notifyStoredAppSessionChange();
  return stored;
}

function sessionContextKey(context: PortalSessionAppContext | undefined): string {
  if (!context) {
    return '';
  }
  return JSON.stringify([
    context.appId ?? '',
    context.authLevel ?? '',
    context.dataScope ?? [],
    context.deploymentMode ?? '',
    context.environment ?? '',
    context.loginScope ?? '',
    context.organizationId ?? '',
    context.permissionScope ?? [],
    context.sessionId ?? '',
    context.standardRoleCodes ?? [],
    context.tenantId,
    context.userId,
  ]);
}

function normalizeSessionToken(value: string): string {
  return value.replace(/^Bearer\s+/i, '').trim();
}

export function getStoredAppSessionToken(now = currentUnixSeconds()): string | undefined {
  return getStoredAppSessionAuthToken(now);
}

export function getStoredAppSessionAuthToken(now = currentUnixSeconds()): string | undefined {
  const token = loadStoredAppSessionToken();
  if (!token) {
    return undefined;
  }
  if (isExpired(token, now)) {
    clearStoredAppSessionToken();
    return undefined;
  }
  return token.authToken;
}

export function getStoredAppSessionAccessToken(now = currentUnixSeconds()): string | undefined {
  const token = loadStoredAppSessionToken();
  if (!token) {
    return undefined;
  }
  if (isExpired(token, now)) {
    clearStoredAppSessionToken();
    return undefined;
  }
  return token.accessToken;
}

export function loadStoredAppSessionToken(): StoredAppSessionToken | null {
  if (memoryToken || storageLoaded) {
    return memoryToken;
  }

  storageLoaded = true;
  const raw = readBrowserStorage();
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isStoredAppSessionToken(parsed)) {
      clearStoredAppSessionToken();
      return null;
    }
    memoryToken = parsed;
    writeBrowserStorage(parsed);
    return parsed;
  } catch {
    clearStoredAppSessionToken();
    return null;
  }
}

export function clearStoredAppSessionToken(): void {
  memoryToken = null;
  storageLoaded = true;
  removeBrowserStorage();
  dispatchPortalSessionChange();
  notifyStoredAppSessionChange();
}

function storedAppSessionIdentity(token: StoredAppSessionToken | null): string | undefined {
  if (!token?.authToken && !token?.accessToken) {
    return undefined;
  }
  return [
    token.sessionId ?? "",
    token.authToken ?? "",
    token.accessToken ?? "",
  ].join("\u0000");
}

/**
 * Synchronizes the in-memory session with another tab's localStorage write.
 *
 * The browser `storage` event is dispatched asynchronously as a task, while an
 * in-flight request's 401 can reject in a microtask before that task runs.
 * Reading the raw storage entry here closes that gap so the stale-401 guard
 * sees the newer session immediately (and notifies token-manager subscribers).
 */
function syncStoredAppSessionFromBrowser(): void {
  const raw = readBrowserStorage();
  if (!raw) {
    return;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isStoredAppSessionToken(parsed)) {
      return;
    }
    if (storedAppSessionIdentity(parsed) === storedAppSessionIdentity(memoryToken)) {
      return;
    }
    memoryToken = parsed;
    storageLoaded = true;
    dispatchPortalSessionChange();
    notifyStoredAppSessionChange();
  } catch {
    // Keep the in-memory session; malformed storage is cleared by load/validate.
  }
}

/**
 * Identity of the browser's currently stored user session.
 *
 * A request captures this identity before dispatch; a 401 is only allowed to
 * clear the portal session while the stored identity still matches. Another
 * tab signing in writes a new session (and revokes the previous one), so an
 * in-flight 401 from the old token pair must not delete the new session.
 */
export function readStoredAppSessionIdentity(): string | undefined {
  syncStoredAppSessionFromBrowser();
  return storedAppSessionIdentity(memoryToken);
}

export function isStoredAppSessionIdentityCurrent(capturedSession: unknown): boolean {
  return readStoredAppSessionIdentity() === capturedSession;
}

export function toPortalIamBridgeSession(
  token: StoredAppSessionToken | null,
): PortalIamBridgeSession | null {
  if (!token?.authToken && !token?.accessToken && !token?.refreshToken) {
    return null;
  }

  return {
    ...(token.accessToken ? { accessToken: token.accessToken } : {}),
    ...(token.authToken ? { authToken: token.authToken } : {}),
    ...(token.refreshToken ? { refreshToken: token.refreshToken } : {}),
    ...(token.sessionId ? { sessionId: token.sessionId } : {}),
    ...(token.context ? { context: toPortalIamBridgeContext(token.context) } : {}),
  };
}

/**
 * Tenant scope the signed-in session operates in, as projected by the server.
 *
 * `API_SPEC.md` §10 makes the verified `access_token` the only tenant
 * authority and forbids the client from choosing tenant scope; `FRONTEND_SPEC.md`
 * forbids a client from parsing JWTs for authorization. This therefore reads
 * only the context the app-session response carried back, and never derives a
 * tenant by decoding the token: a locally decoded claim would be a second,
 * unverified authority and would disagree across hosts whose storage partitions
 * differ (desktop WebView vs. browser tab).
 *
 * Callers reach this value for display and for routes whose shape is
 * `/iam/tenants/{tenantId}/...`; the server still verifies it against the token
 * claims and answers `40304` on a mismatch, per `API_SPEC.md` §10.4.
 */
export function resolveStoredPortalTenantId(token: StoredAppSessionToken | null = loadStoredAppSessionToken()): string | undefined {
  const tenantId = token?.context?.tenantId?.trim();
  return tenantId ? tenantId : undefined;
}

function readAppSessionPayload(result: unknown): Record<string, unknown> {
  return readApiRecord(result);
}

function isExpired(token: StoredAppSessionToken, now: number): boolean {
  if (typeof token.expiresAt !== 'number') {
    return false;
  }
  return token.expiresAt <= now + EXPIRY_SKEW_SECONDS;
}

export function shouldRefreshStoredAppSession(now = currentUnixSeconds()): boolean {
  const token = loadStoredAppSessionToken();
  if (!token || typeof token.expiresAt !== 'number') {
    return false;
  }
  if (token.expiresAt <= now + EXPIRY_SKEW_SECONDS) {
    return false;
  }
  return token.expiresAt <= now + REFRESH_THRESHOLD_SECONDS;
}

export function getStoredAppSessionExpiry(): number | undefined {
  const token = loadStoredAppSessionToken();
  return token?.expiresAt;
}

function isStoredAppSessionToken(value: unknown): value is StoredAppSessionToken {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.accessToken === 'string' &&
    value.accessToken.length > 0 &&
    typeof value.authToken === 'string' &&
    value.authToken.length > 0 &&
    typeof value.storedAt === 'number' &&
    Number.isFinite(value.storedAt) &&
    (value.context === undefined || isPortalSessionAppContext(value.context)) &&
    (value.expiresAt === undefined ||
      (typeof value.expiresAt === 'number' && Number.isFinite(value.expiresAt))) &&
    (value.refreshToken === undefined ||
      (typeof value.refreshToken === 'string' && value.refreshToken.length > 0)) &&
    (value.sessionId === undefined ||
      (typeof value.sessionId === 'string' && value.sessionId.length > 0))
  );
}

function readPortalSessionContext(record: Record<string, unknown>): PortalSessionAppContext | undefined {
  const context = record.context;
  if (!isRecord(context)) {
    return undefined;
  }

  const tenantId = readString(context, 'tenantId');
  const userId = readString(context, 'userId');
  // `sessionId` is optional on the context type and older/partial IAM
  // responses omit it. Requiring it here discarded the whole context —
  // including permissionScope and standardRoleCodes — and left an otherwise
  // valid administrator session with an empty permission scope.
  const sessionId = readString(context, 'sessionId');
  if (!tenantId || !userId) {
    return undefined;
  }

  const organizationId = readString(context, 'organizationId');
  const loginScope = readLoginScope(context);
  const appId = readString(context, 'appId');
  const environment = readString(context, 'environment');
  const deploymentMode = readString(context, 'deploymentMode');
  const authLevel = readString(context, 'authLevel');
  const dataScope = readStringArray(context.dataScope);
  const permissionScope = readStringArray(context.permissionScope);
  const standardRoleCodes = readStringArray(context.standardRoleCodes);

  return {
    tenantId,
    userId,
    sessionId,
    ...(organizationId ? { organizationId } : {}),
    ...(loginScope ? { loginScope } : {}),
    ...(appId ? { appId } : {}),
    ...(environment ? { environment } : {}),
    ...(deploymentMode ? { deploymentMode } : {}),
    ...(authLevel ? { authLevel } : {}),
    ...(dataScope ? { dataScope } : {}),
    ...(permissionScope ? { permissionScope } : {}),
    ...(standardRoleCodes ? { standardRoleCodes } : {}),
  };
}

function isPortalSessionAppContext(value: unknown): value is PortalSessionAppContext {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.tenantId === 'string' &&
    value.tenantId.length > 0 &&
    typeof value.userId === 'string' &&
    value.userId.length > 0
  );
}

function toPortalIamBridgeContext(context: PortalSessionAppContext): PortalIamBridgeSession['context'] {
  return {
    // An IAM-issued session already carries the anchor; the fallback is the
    // configured deploy application, never the retired IAM runtime app id.
    appId: context.appId ?? resolveCloudRouterDeployApplicationId(),
    authLevel: toIamAuthLevel(context.authLevel),
    dataScope: [...(context.dataScope ?? [])],
    deploymentMode: normalizeIamDeploymentMode(context.deploymentMode),
    environment: toIamEnvironment(context.environment),
    ...(context.loginScope ? { loginScope: context.loginScope } : {}),
    organizationId: context.organizationId,
    permissionScope: [...(context.permissionScope ?? [])],
    standardRoleCodes: [...(context.standardRoleCodes ?? [])],
    sessionId: context.sessionId ?? '',
    tenantId: context.tenantId,
    userId: context.userId,
  };
}

function normalizeIamDeploymentMode(value: string | undefined): 'local' | 'private' | 'saas' {
  if (value === 'local' || value === 'standalone') {
    return 'local';
  }
  if (value === 'saas' || value === 'cloud') {
    return 'saas';
  }
  return 'private';
}

function toIamEnvironment(value: string | undefined): 'dev' | 'prod' | 'test' {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'prod' || normalized === 'production' || normalized === 'staging') {
    return 'prod';
  }
  if (normalized === 'test' || normalized === 'testing') {
    return 'test';
  }
  return 'dev';
}

function toIamAuthLevel(value: string | undefined): 'anonymous' | 'password' | 'mfa' | 'system' {
  if (value === 'anonymous' || value === 'password' || value === 'mfa' || value === 'system') {
    return value;
  }
  return 'password';
}

function readStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const items = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
  return items.length > 0 ? items : undefined;
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === 'string' ? value.trim() : '';
}

function readLoginScope(record: Record<string, unknown>): 'TENANT' | 'ORGANIZATION' | undefined {
  const normalized = readString(record, 'loginScope').toUpperCase();
  return normalized === 'TENANT' || normalized === 'ORGANIZATION' ? normalized : undefined;
}

function readNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    return Number(value);
  }
  return Number.NaN;
}

function readOptionalExpiry(record: Record<string, unknown>, key: string): number | undefined {
  const value = record[key];
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsedNumber = readNumber(record, key);
  if (Number.isFinite(parsedNumber)) {
    return parsedNumber;
  }
  if (typeof value === 'string') {
    const parsedTime = Date.parse(value);
    if (Number.isFinite(parsedTime)) {
      return Math.floor(parsedTime / 1000);
    }
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function currentUnixSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function notifyStoredAppSessionChange(): void {
  for (const listener of storedAppSessionChangeListeners) {
    listener();
  }
}

function readBrowserStorage(): string | null {
  const localRaw = readLocalStorage();
  if (localRaw) {
    return localRaw;
  }

  // Legacy sessionStorage payloads (pre-cross-tab builds) are migrated to localStorage.
  const legacySessionRaw = readSessionStorage();
  if (!legacySessionRaw) {
    return null;
  }

  try {
    const parsed = JSON.parse(legacySessionRaw) as unknown;
    if (isStoredAppSessionToken(parsed)) {
      writeLocalStorage(parsed);
    }
  } catch {
    // Legacy sessionStorage payloads are cleared below.
  }
  removeSessionStorage();
  return readLocalStorage();
}

function writeBrowserStorage(token: StoredAppSessionToken): void {
  writeLocalStorage(token);
  removeSessionStorage();
}

function removeBrowserStorage(): void {
  removeLocalStorage();
  removeSessionStorage();
}

function readLocalStorage(): string | null {
  try {
    return globalThis.localStorage?.getItem(APP_SESSION_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function writeLocalStorage(token: StoredAppSessionToken): void {
  try {
    globalThis.localStorage?.setItem(APP_SESSION_STORAGE_KEY, JSON.stringify(token));
  } catch {
    // Memory storage remains available for restrictive browser contexts.
  }
}

function removeLocalStorage(): void {
  try {
    globalThis.localStorage?.removeItem(APP_SESSION_STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

function readSessionStorage(): string | null {
  try {
    return globalThis.sessionStorage?.getItem(APP_SESSION_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function removeSessionStorage(): void {
  try {
    globalThis.sessionStorage?.removeItem(APP_SESSION_STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

// Cross-tab synchronization: when another tab writes/removes the session token,
// invalidate the in-memory cache and notify subscribers so SDK clients and UI
// re-read from localStorage. The storage event fires only in *other* tabs.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key !== STORAGE_EVENT_KEY) {
      return;
    }
    memoryToken = null;
    storageLoaded = false;
    loadStoredAppSessionToken();
    dispatchPortalSessionChange();
    notifyStoredAppSessionChange();
  });
}
