/**
 * Bridges the Cloud Router portal app session into the embedded Agents
 * workbench session store.
 *
 * The workbench expects an Agents session (`@sdkwork/agents-pc-core/session`)
 * for its account-scoped browser storage and for local permission projection.
 * Cloud Router hosts that package with its own stored portal session, so
 * without this bridge the workbench would fall back to the `anonymous` storage
 * scope: creative drafts, prompt history, session titles and hidden-turn state
 * would be shared between every signed-in account on the same origin.
 *
 * This module is the only writes-into-Agents side of the host adapter. It
 * copies the server-projected session context verbatim (never decodes a JWT)
 * and clears account-scoped workbench data on sign-out and on an
 * organization-scope change.
 */
import {
  creativeModelCatalogService,
  resetAgentLlmModelsCache,
} from '@sdkwork/agents-pc-commons';
import {
  clearAccountScopedStorage,
  clearAppSdkSessionTokens,
  persistAppSdkSessionTokens,
  readAppSdkSessionTokens,
  type SdkworkChatSession,
} from '@sdkwork/agents-pc-core/session';
import { resolveCloudRouterDeployApplicationId } from '@sdkwork/cloudroutes-pc-commons/deploy-application-id';
import {
  loadStoredAppSessionToken,
  subscribeStoredAppSessionChange,
  type StoredAppSessionToken,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

type AgentsSessionContext = NonNullable<SdkworkChatSession['context']>;
type PortalSessionAppContext = NonNullable<StoredAppSessionToken['context']>;

const ORG_SCOPE_MARKER_KEY = 'sdkwork.cloudRouter.playgroundAgentsOrgScope';
const SIGNED_OUT_FINGERPRINT = 'signed-out';
const FALLBACK_APP_ID = 'sdkwork-cloudrouter';

let lastSyncedFingerprint: string | undefined;
let installedBridgeTeardown: (() => void) | null = null;

function readStorageItem(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorageItem(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Storage can be unavailable in private or embedded contexts; the
    // in-memory Agents account scope still updates in this page life.
  }
}

function removeStorageItem(key: string): void {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Nothing to remove when storage is unavailable.
  }
}

/**
 * Removes every account-scoped workbench key for the given storage scope.
 *
 * The Agents account-scoped key convention appends `::<tenantId>:<userId>` to
 * every user-content base key. Sweeping by suffix covers keys whose base-key
 * prefix is not in the helper's static allow-list (remembered prompts, model
 * preferences), so an organization switch or sign-out cannot leave the
 * previous scope's data behind.
 */
function sweepAccountScopedStorage(scopeId?: string, includeAnonymous = true): void {
  const suffixes = [
    ...(includeAnonymous ? ['::anonymous'] : []),
    ...(scopeId ? [`::${scopeId}`] : []),
  ];
  try {
    const storage = globalThis.localStorage;
    if (!storage) {
      return;
    }
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key && suffixes.some((suffix) => key.endsWith(suffix))) {
        storage.removeItem(key);
      }
    }
  } catch {
    // Storage can be unavailable in private or embedded contexts.
  }
}

function accountScopeIdOf(context: PortalSessionAppContext | undefined): string | undefined {
  const tenantId = context?.tenantId?.trim();
  const userId = context?.userId?.trim();
  return tenantId && userId ? `${tenantId}:${userId}` : undefined;
}

/**
 * Parses the organization-scope marker into its account and scope tokens.
 *
 * The marker is `<tenantId>:<userId>:<scopeToken>`. The first two segments are
 * the account scope; everything after them is the login-scope / organization
 * token, so a loginScope inserted there cannot shift the account boundary.
 */
function parseScopeMarker(marker: string | null): {
  accountScopeId: string;
  scopeToken: string;
} | undefined {
  if (!marker) {
    return undefined;
  }
  const firstSeparator = marker.indexOf(':');
  const secondSeparator = firstSeparator >= 0 ? marker.indexOf(':', firstSeparator + 1) : -1;
  if (firstSeparator <= 0 || secondSeparator <= firstSeparator + 1) {
    return undefined;
  }
  return {
    accountScopeId: marker.slice(0, secondSeparator),
    scopeToken: marker.slice(secondSeparator + 1),
  };
}

function scopeTokenOf(context: PortalSessionAppContext | undefined): string {
  const organizationScope = context?.organizationId?.trim() || '0';
  const loginScope = context?.loginScope?.trim().toUpperCase() || 'UNKNOWN';
  return `${loginScope}:${organizationScope}`;
}

function buildScopeMarker(context: PortalSessionAppContext | undefined): string | undefined {
  const accountScopeId = accountScopeIdOf(context);
  return accountScopeId ? `${accountScopeId}:${scopeTokenOf(context)}` : undefined;
}

function readMarkerAccountScopeId(): string | undefined {
  return parseScopeMarker(readStorageItem(ORG_SCOPE_MARKER_KEY))?.accountScopeId;
}

function readPersistedAgentsAccountScopeId(): string | undefined {
  try {
    const context = readAppSdkSessionTokens()?.context;
    const tenantId = context?.tenantId?.trim();
    const userId = context?.userId?.trim();
    return tenantId && userId ? `${tenantId}:${userId}` : undefined;
  } catch {
    return undefined;
  }
}

function clearWorkbenchAccountStorage(scopeId: string | undefined, includeAnonymous = true): void {
  if (!scopeId) {
    return;
  }
  clearAccountScopedStorage([scopeId]);
  sweepAccountScopedStorage(scopeId, includeAnonymous);
}

/**
 * A previous page load could have persisted the Agents session without the
 * scope marker (for example a storage failure after the old bridge wrote the
 * session). Sweep that persisted account's keys before the new account is
 * written, so a direct account switch never leaves non-allowlisted keys such
 * as the prompt cache behind.
 */
function clearStalePersistedAgentsAccountScope(context: PortalSessionAppContext | undefined): void {
  const tenantId = context?.tenantId?.trim();
  const userId = context?.userId?.trim();
  if (!tenantId || !userId) {
    return;
  }
  const accountScopeId = `${tenantId}:${userId}`;
  const persistedScopeId = readPersistedAgentsAccountScopeId();
  if (!persistedScopeId || persistedScopeId === accountScopeId) {
    return;
  }
  clearWorkbenchAccountStorage(persistedScopeId);
  clearAppSdkSessionTokens();
  resetWorkbenchCatalogCache();
}

/**
 * Drops server-derived model catalog state that is cached globally by the
 * Agents workbench. The remote layer can differ per account/organization, so
 * it must not survive a scope change.
 */
function resetWorkbenchCatalogCache(): void {
  try {
    creativeModelCatalogService.reset();
  } catch {
    // Catalog reset only touches browser storage and in-memory layers.
  }
  try {
    resetAgentLlmModelsCache();
  } catch {
    // The session-scoped LLM model cache only holds a promise result.
  }
  removeStorageItem('sdkwork_creative_model_catalog_remote_v4');
  removeStorageItem('sdkwork_creative_selected_models_v1');
}

function resolveAppId(context: PortalSessionAppContext | undefined): string {
  const projected = context?.appId?.trim();
  if (projected) {
    return projected;
  }
  try {
    return resolveCloudRouterDeployApplicationId();
  } catch {
    return FALLBACK_APP_ID;
  }
}

function normalizeAgentsEnvironment(value: string | undefined): AgentsSessionContext['environment'] {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized === 'prod' || normalized === 'production' || normalized === 'staging') {
    return 'prod';
  }
  if (normalized === 'test' || normalized === 'testing') {
    return 'test';
  }
  return 'dev';
}

function normalizeAgentsDeploymentMode(
  value: string | undefined,
): AgentsSessionContext['deploymentMode'] {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized === 'local' || normalized === 'standalone') {
    return 'local';
  }
  if (normalized === 'saas' || normalized === 'cloud') {
    return 'saas';
  }
  return 'private';
}

function normalizeAgentsAuthLevel(value: string | undefined): AgentsSessionContext['authLevel'] {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized === 'anonymous' || normalized === 'password' || normalized === 'mfa' || normalized === 'system') {
    return normalized;
  }
  return 'password';
}

function buildAgentsSessionContext(context: PortalSessionAppContext | undefined): AgentsSessionContext | undefined {
  const tenantId = context?.tenantId?.trim();
  const userId = context?.userId?.trim();
  if (!context || !tenantId || !userId) {
    return undefined;
  }
  return {
    appId: resolveAppId(context),
    tenantId,
    userId,
    ...(context.sessionId ? { sessionId: context.sessionId } : {}),
    ...(context.organizationId ? { organizationId: context.organizationId } : {}),
    ...(context.loginScope ? { loginScope: context.loginScope } : {}),
    environment: normalizeAgentsEnvironment(context.environment),
    deploymentMode: normalizeAgentsDeploymentMode(context.deploymentMode),
    authLevel: normalizeAgentsAuthLevel(context.authLevel),
    ...(context.dataScope?.length ? { dataScope: [...context.dataScope] } : {}),
    ...(context.permissionScope?.length ? { permissionScope: [...context.permissionScope] } : {}),
    ...(context.standardRoleCodes?.length ? { standardRoleCodes: [...context.standardRoleCodes] } : {}),
  };
}

function buildAgentsSession(token: StoredAppSessionToken): SdkworkChatSession {
  const context = buildAgentsSessionContext(token.context);
  return {
    accessToken: token.accessToken,
    authToken: token.authToken,
    ...(token.refreshToken ? { refreshToken: token.refreshToken } : {}),
    ...(token.sessionId ? { sessionId: token.sessionId } : {}),
    ...(context ? { context } : {}),
  };
}

function fingerprintOf(token: StoredAppSessionToken): string {
  const context = token.context;
  return JSON.stringify([
    token.authToken,
    token.accessToken,
    token.refreshToken ?? '',
    token.sessionId ?? '',
    context?.appId ?? '',
    context?.tenantId ?? '',
    context?.userId ?? '',
    context?.organizationId ?? '',
    context?.loginScope ?? '',
    context?.sessionId ?? '',
    context?.environment ?? '',
    context?.deploymentMode ?? '',
    context?.authLevel ?? '',
    context?.dataScope ?? [],
    context?.permissionScope ?? [],
    context?.standardRoleCodes ?? [],
  ]);
}

function clearOrganizationScopedWorkbenchDataIfChanged(context: PortalSessionAppContext | undefined): void {
  const accountScopeId = accountScopeIdOf(context);
  const scopeMarker = buildScopeMarker(context);
  if (!accountScopeId || !scopeMarker) {
    return;
  }
  const previous = readStorageItem(ORG_SCOPE_MARKER_KEY);
  const parsedPrevious = parseScopeMarker(previous);
  if (!parsedPrevious) {
    // A cache written without a usable scope marker cannot be attributed to
    // the current login scope. Clear the account's scoped data (including the
    // legacy unscoped keys) and the global catalog before the workbench reads
    // it, so a lost marker can never leak a previous organization's content.
    // The anonymous pre-sign-in bucket stays intact: it belongs to no account.
    clearWorkbenchAccountStorage(accountScopeId, false);
    resetWorkbenchCatalogCache();
  } else if (previous !== scopeMarker) {
    const sameAccount = parsedPrevious.accountScopeId === accountScopeId;
    if (!sameAccount) {
      // A direct account switch without an intermediate sign-out still
      // clears the previous account's workbench data.
      clearWorkbenchAccountStorage(parsedPrevious.accountScopeId);
    } else {
      // Switching organization or login scope inside the same account must
      // not carry the previous scope's local creative state into the new one.
      clearWorkbenchAccountStorage(accountScopeId);
    }
    clearAppSdkSessionTokens();
    resetWorkbenchCatalogCache();
  }
  writeStorageItem(ORG_SCOPE_MARKER_KEY, scopeMarker);
}

/**
 * Identity scope of the embedded workbench for a stored portal session.
 *
 * The workbench keeps sessions, drafts and model selections in React state.
 * Clearing browser storage is not enough when the user switches account,
 * organization or login scope while the Playground stays mounted: the host
 * must remount the workbench for the new scope so no in-memory state from the
 * previous scope remains visible. Token refreshes within one scope keep the
 * same key and leave the mounted session untouched.
 */
export function resolvePlaygroundAgentsSessionScopeKey(
  token: StoredAppSessionToken | null = loadStoredAppSessionToken(),
): string {
  const context = token?.context;
  if (!token?.authToken || !token?.accessToken || !context?.tenantId || !context?.userId) {
    return 'signed-out';
  }
  return JSON.stringify([
    context.appId ?? '',
    context.tenantId,
    context.userId,
    context.loginScope ?? '',
    context.organizationId ?? '',
    [...(context.permissionScope ?? [])].sort(),
    [...(context.standardRoleCodes ?? [])].sort(),
    [...(context.dataScope ?? [])].sort(),
  ]);
}

/**
 * Synchronizes the embedded Agents session (and its account-scoped storage
 * namespace) with the current Cloud Router portal session.
 *
 * Repeated calls for the same session are idempotent. The function never
 * throws into the host render path.
 */
export function syncPlaygroundAgentsSession(): void {
  const token = loadStoredAppSessionToken();
  if (!token?.authToken || !token.accessToken) {
    if (lastSyncedFingerprint !== SIGNED_OUT_FINGERPRINT) {
      lastSyncedFingerprint = SIGNED_OUT_FINGERPRINT;
      const signedOutScopeId = readMarkerAccountScopeId() ?? readPersistedAgentsAccountScopeId();
      if (signedOutScopeId) {
        clearWorkbenchAccountStorage(signedOutScopeId);
      }
      sweepAccountScopedStorage();
      clearAppSdkSessionTokens();
      resetWorkbenchCatalogCache();
      removeStorageItem(ORG_SCOPE_MARKER_KEY);
    }
    return;
  }
  const fingerprint = fingerprintOf(token);
  if (fingerprint === lastSyncedFingerprint) {
    return;
  }
  try {
    clearStalePersistedAgentsAccountScope(token.context);
    clearOrganizationScopedWorkbenchDataIfChanged(token.context);
    persistAppSdkSessionTokens(buildAgentsSession(token));
    lastSyncedFingerprint = fingerprint;
  } catch (error) {
    // A malformed legacy token must not break the Playground render; the
    // workbench keeps its own anonymous/account fallback and the API layer
    // still rejects the credential.
    console.error('Failed to bridge the portal session into the Agents workbench', error);
  }
}

/**
 * Installs the session bridge for the mounted Playground route.
 *
 * @returns teardown that unsubscribes from portal session changes.
 */
export function installPlaygroundAgentsSessionBridge(): () => void {
  syncPlaygroundAgentsSession();
  return subscribeStoredAppSessionChange(() => {
    syncPlaygroundAgentsSession();
  });
}

/**
 * Installs the session bridge once for the page lifetime.
 *
 * The bridge must keep listening after the Playground route unmounts so a
 * portal sign-out or token refresh on another page still clears/updates the
 * embedded Agents session.
 */
export function startPlaygroundAgentsSessionBridge(): void {
  syncPlaygroundAgentsSession();
  if (installedBridgeTeardown) {
    return;
  }
  installedBridgeTeardown = subscribeStoredAppSessionChange(() => {
    syncPlaygroundAgentsSession();
  });
}

/** Test seam: forget the last synchronized fingerprint and page bridge. */
export function resetPlaygroundAgentsSessionBridgeForTests(): void {
  lastSyncedFingerprint = undefined;
  installedBridgeTeardown?.();
  installedBridgeTeardown = null;
}
