import type { IamAppContext } from '@sdkwork/iam-contracts';
import type { IamContextStore, IamRuntime } from '@sdkwork/iam-runtime';
import type { SdkworkAppbasePcAuthSessionBridgeSession } from '@sdkwork/auth-runtime-pc-react/appbasePcAuthSessionBridge';
import {
  loadStoredAppSessionToken,
  storeAppSessionFromResult,
  type StoredAppSessionToken,
} from './app-session-token.ts';
import type { PortalSessionAppContext } from './portal-session-types.ts';
import { resolveCloudRouterDeployApplicationId } from './deploy-application-id.ts';

type CloudRouterIamSessionLike = SdkworkAppbasePcAuthSessionBridgeSession & {
  accessToken?: string;
  authToken?: string;
  refreshToken?: string;
  user?: unknown;
  userInfo?: unknown;
  context?: unknown;
  sessionId?: string;
};

export function bindCloudRouterIamSessionProjection(runtime: IamRuntime): void {
  const auth = runtime.service.auth;
  wrapIamSessionMethod(auth.registrations, 'create', () => hydrateCloudRouterCurrentSession(runtime));
  wrapIamSessionMethod(auth.sessions, 'create', () => hydrateCloudRouterCurrentSession(runtime));
  wrapIamSessionMethod(auth.sessions, 'refresh', () => hydrateCloudRouterCurrentSession(runtime));
  wrapIamSessionMethod(auth.sessions.current, 'retrieve');
  wrapIamSessionMethod(auth.sessions.current, 'update', () => hydrateCloudRouterCurrentSession(runtime));

  const oauth = runtime.service.oauth;
  wrapIamSessionMethod(oauth.deviceAuthorizations, 'create');
  wrapIamSessionMethod(oauth.deviceAuthorizations, 'retrieve');
  wrapIamSessionMethod(
    oauth.deviceAuthorizations.passwordCompletions,
    'create',
    () => hydrateCloudRouterCurrentSession(runtime),
  );
  wrapIamSessionMethod(oauth.deviceAuthorizations.scans, 'create');
}

export function patchCloudRouterIamContextStore(contextStore: IamContextStore): void {
  if (!contextStore?.clear) {
    return;
  }

  contextStore.clear = async () => {
    const stored = loadStoredAppSessionToken();
    if (!stored?.context) {
      return;
    }

    const nextSession: StoredAppSessionToken = { ...stored };
    delete nextSession.context;
    storeAppSessionFromResult(nextSession);
  };
}

function wrapIamSessionMethod(
  resource: object,
  methodName: string,
  hydrateContext?: () => Promise<void>,
): void {
  const mutableResource = resource as Record<string, unknown>;
  const original = mutableResource[methodName];
  if (typeof original !== 'function') {
    return;
  }

  mutableResource[methodName] = async (...args: unknown[]) => {
    const result = await original.apply(resource, args);
    const sessionLike = result as CloudRouterIamSessionLike;
    // The sign-in/ registration response is the authority for the session it
    // just issued. Persisting it must never turn a server-side success into a
    // client-side failure: a storage quirk (private mode, quota, a partial
    // payload) would otherwise surface as "registration failed" after the
    // account was already created.
    syncCloudRouterIamSession(sessionLike);
    if (hydrateContext && shouldHydrateCloudRouterAppContext(sessionLike)) {
      // The hydrate call is a best-effort enrichment. `sessions.current` runs
      // through this same wrapper and re-syncs storage, so a hydrate failure
      // must leave the freshly registered session in place instead of aborting
      // the caller with an error the user cannot act on.
      try {
        await hydrateContext();
      } catch {
        // Enrichment is optional; the registered session already carries
        // everything the registration response returned.
      }
    }
    return augmentIamApiResultWithStoredContext(sessionLike);
  };
}

async function hydrateCloudRouterCurrentSession(runtime: IamRuntime): Promise<void> {
  const stored = loadStoredAppSessionToken();
  if (stored?.context?.tenantId) {
    return;
  }
  await runtime.service.auth.sessions.current.retrieve();
}

function shouldHydrateCloudRouterAppContext(value: unknown): boolean {
  const stored = loadStoredAppSessionToken();
  if (stored?.context?.tenantId) {
    return false;
  }
  const sessionLike = value as CloudRouterIamSessionLike | undefined;
  return Boolean(sessionLike?.authToken && sessionLike.accessToken && !sessionLike.context);
}

function syncCloudRouterIamSession(iamSession: CloudRouterIamSessionLike): void {
  if (!iamSession.authToken && !iamSession.accessToken && !iamSession.refreshToken) {
    return;
  }
  try {
    storeAppSessionFromResult(iamSession);
  } catch {
    // Never fail the IAM call because the local mirror could not be written:
    // the response the server produced is still the source of truth and the
    // caller decides how to present a session it cannot persist.
  }
}

function augmentIamApiResultWithStoredContext(
  apiResult: CloudRouterIamSessionLike,
): CloudRouterIamSessionLike {
  if (readIamContextTenantId(apiResult.context)) {
    return apiResult;
  }

  if (!apiResult.authToken || !apiResult.accessToken) {
    return apiResult;
  }

  const stored = loadStoredAppSessionToken();
  const context = toIamAppContext(stored?.context);
  if (!context) {
    return apiResult;
  }

  return {
    ...apiResult,
    context,
    sessionId: apiResult.sessionId ?? context.sessionId ?? stored?.sessionId,
  };
}

function readIamContextTenantId(context: unknown): string | undefined {
  if (!context || typeof context !== 'object') {
    return undefined;
  }

  const record = context as Record<string, unknown>;
  return normalizeScalar(record.tenantId) ?? normalizeScalar(record.tenant_id);
}

function toIamAppContext(context: PortalSessionAppContext | undefined): IamAppContext | undefined {
  if (!context?.tenantId || !context.userId || !context.sessionId) {
    return undefined;
  }

  return {
    // An IAM-issued session already carries the anchor; a session stored before
    // the IAM hard cut is re-projected onto the configured anchor instead of the
    // retired IAM runtime app id.
    appId: context.appId ?? resolveCloudRouterDeployApplicationId(),
    authLevel: toIamAuthLevel(context.authLevel),
    dataScope: [...(context.dataScope ?? [])],
    deploymentMode: normalizeIamDeploymentMode(context.deploymentMode),
    environment: toIamEnvironment(context.environment),
    ...(context.loginScope ? { loginScope: context.loginScope } : {}),
    organizationId: context.organizationId,
    permissionScope: [...(context.permissionScope ?? [])],
    standardRoleCodes: [...(context.standardRoleCodes ?? [])],
    sessionId: context.sessionId,
    tenantId: context.tenantId,
    userId: context.userId,
  };
}

function normalizeIamDeploymentMode(value: string | undefined): IamAppContext['deploymentMode'] {
  if (value === 'local' || value === 'standalone') {
    return 'local';
  }
  if (value === 'saas' || value === 'cloud') {
    return 'saas';
  }
  if (value === 'private') {
    return 'private';
  }
  return 'private';
}

function toIamEnvironment(value: string | undefined): IamAppContext['environment'] {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'prod' || normalized === 'production' || normalized === 'staging') {
    return 'prod';
  }
  if (normalized === 'test' || normalized === 'testing') {
    return 'test';
  }
  return 'dev';
}

function toIamAuthLevel(value: string | undefined): IamAppContext['authLevel'] {
  if (value === 'anonymous' || value === 'password' || value === 'mfa' || value === 'system') {
    return value;
  }
  return 'password';
}

function normalizeScalar(value: unknown): string | undefined {
  const normalized = typeof value === 'number' && Number.isFinite(value)
    ? String(value)
    : typeof value === 'string'
      ? value.trim()
      : '';
  return normalized || undefined;
}
