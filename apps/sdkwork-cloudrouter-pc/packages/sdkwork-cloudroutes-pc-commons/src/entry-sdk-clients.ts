import {
  allowedAuthProjectionBodySelectorKeysForPath,
  allowedAuthProjectionQuerySelectorKeysForPath,
  omitAuthProjectionBody,
  omitAuthProjectionHeaders,
  omitAuthProjectionQuery,
} from './auth-projection.ts';
import { createTokenManager, type AuthTokenManager, type AuthTokens } from '@sdkwork/sdk-common';
import { SdkworkAppClient, type SdkworkAppConfig } from '@sdkwork/cloudrouter-app-sdk';
import {
  SdkworkAppClient as SdkworkAppbaseAppClient,
  type SdkworkAppConfig as SdkworkAppbaseAppConfig,
} from '@sdkwork/iam-app-sdk';
import {
  attachSdkworkSdkSessionAuthBoundary,
  type SdkworkSdkClientWithHttp,
} from '@sdkwork/auth-runtime-pc-react/attachSdkworkSdkSessionAuthBoundary';
import {
  handleSdkworkSessionAuthUnauthorizedError,
  resetSdkworkSessionAuthRedirectState,
} from '@sdkwork/auth-runtime-pc-react/handleSdkworkSessionAuthUnauthorizedError';
import { isSdkworkSdkSessionAuthError } from '@sdkwork/auth-runtime-pc-react/sdkSessionAuthError';
import { readBootstrapAccessTokenFromProcessEnv } from '@sdkwork/iam-credential-entry';
import {
  clearStoredAppSessionToken,
  isStoredAppSessionIdentityCurrent,
  loadStoredAppSessionToken,
  readStoredAppSessionIdentity,
  subscribeStoredAppSessionChange,
} from './app-session-token.ts';
import { buildPortalAuthLoginRedirect, isProtectedPortalPath } from './portal-auth.ts';
import { normalizeGeneratedSdkBaseUrl, resolveSharedDependencySurfaceBaseUrl } from './sdk-base-url.ts';
import {
  attachSdkworkSdkLocaleBoundary,
  type SdkworkSdkLocaleBoundaryClient,
} from './sdk-locale.ts';
import { readCloudRouterRuntimeEnv } from './utils/env.ts';

export const APP_API_PREFIX = '/app/v3/api';
export const BACKEND_API_PREFIX = '/backend/v3/api';
export const OPEN_API_PREFIX = '/v1';
export const DRIVE_OPEN_API_PREFIX = '/open/v3/api';
export const FEEDS_OPEN_API_PREFIX = '/feeds/v3/api';
export const MEMORY_OPEN_API_PREFIX = '/mem/v3/api';
export const AGENT_OPEN_API_PREFIX = '/agent/v3/api';
export const CLOUD_API_PREFIX = '/cloud/v3';
export const PAYMENT_API_PREFIX = '/payments/v3';
export const PAAS_API_PREFIX = '/paas/v3';

export function requiresClientContextSelectorSanitization(path: string): boolean {
  const normalized = path.split('?')[0]?.toLowerCase() ?? '';
  if (normalized.includes(BACKEND_API_PREFIX)) {
    return false;
  }
  return (
    normalized.includes(APP_API_PREFIX)
    || normalized.startsWith(OPEN_API_PREFIX)
    || normalized.includes(DRIVE_OPEN_API_PREFIX)
    || normalized.includes(MEMORY_OPEN_API_PREFIX)
    || normalized.includes(AGENT_OPEN_API_PREFIX)
  );
}

export function sanitizeSdkHttpRequestOptions(path: string, options: unknown): unknown {
  if (typeof options !== 'object' || options === null || Array.isArray(options)) {
    return options;
  }
  const requestOptions = options as Record<string, unknown>;
  const next: Record<string, unknown> = { ...requestOptions };
  if ('headers' in requestOptions) {
    const headers = omitAuthProjectionHeaders(
      requestOptions.headers as Record<string, string> | undefined,
    );
    if (headers) {
      next.headers = headers;
    } else {
      delete next.headers;
    }
  }
  if (requiresClientContextSelectorSanitization(path)) {
    if ('params' in requestOptions) {
      const params = omitAuthProjectionQuery(
        requestOptions.params as Record<string, string | number | boolean | undefined> | undefined,
        allowedAuthProjectionQuerySelectorKeysForPath(path),
      );
      if (params) {
        next.params = params;
      } else {
        delete next.params;
      }
    }
    if ('body' in requestOptions) {
      next.body = omitAuthProjectionBody(
        requestOptions.body,
        allowedAuthProjectionBodySelectorKeysForPath(path),
      );
    }
  }
  return next;
}


export type CloudRouterGeneratedSdkType =
  | 'app'
  | 'backend'
  | 'ai'
  | 'drive'
  | 'feeds'
  | 'memory'
  | 'agent'
  | 'payment'
  | 'iaas'
  | 'paas';

export interface CloudRouterGeneratedSdkMetadata {
  name: string;
  packageName: string;
  version: string;
  sdkType: CloudRouterGeneratedSdkType;
  apiPrefix: string;
  runtimeEnvName: string;
  sourceDir: string;
  archiveLanguage: 'typescript';
  archiveName: string;
  description: string;
}

export const CLOUDROUTER_APP_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkAppClient',
  packageName: '@sdkwork/cloudrouter-app-sdk',
  version: '0.1.5',
  sdkType: 'app',
  apiPrefix: APP_API_PREFIX,
  runtimeEnvName: 'VITE_CLOUDROUTER_APP_API_BASE_URL',
  sourceDir: 'sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-cloudrouter-app-sdk-typescript-0.1.5.zip',
  description: 'SDKWork Cloud Router app API SDK',
};

export const CLOUDROUTER_BACKEND_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkBackendClient',
  packageName: '@sdkwork/cloudrouter-backend-sdk',
  version: '0.1.6',
  sdkType: 'backend',
  apiPrefix: BACKEND_API_PREFIX,
  runtimeEnvName: 'VITE_CLOUDROUTER_BACKEND_API_BASE_URL',
  sourceDir: 'sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-cloudrouter-backend-sdk-typescript-0.1.6.zip',
  description: 'SDKWork Cloud Router backend API SDK',
};

export const MODELS_APP_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkAppClient',
  packageName: '@sdkwork/models-app-sdk',
  version: '0.1.0',
  sdkType: 'app',
  apiPrefix: APP_API_PREFIX,
  runtimeEnvName: 'VITE_SDKWORK_MODELS_APP_API_BASE_URL',
  sourceDir: 'sdks/sdkwork-models-app-sdk/sdkwork-models-app-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-models-app-sdk-typescript-0.1.0.zip',
  description: 'SDKWork Models app catalog API SDK',
};

export const CLOUDROUTER_AI_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkAiClient',
  packageName: '@sdkwork/cloudrouter-open-sdk',
  version: '0.1.6',
  sdkType: 'ai',
  apiPrefix: OPEN_API_PREFIX,
  runtimeEnvName: 'VITE_CLOUDROUTER_OPEN_API_BASE_URL',
  sourceDir: 'sdks/cloudrouter-open-sdk/cloudrouter-open-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-cloudrouter-open-sdk-typescript-0.1.6.zip',
  description: 'SDKWork OpenAI-compatible AI API SDK',
};

export const CLOUDROUTER_LLM_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  ...CLOUDROUTER_AI_SDK_REFERENCE_METADATA,
  description: 'SDKWork LLM Open API SDK',
};

export const CLOUDROUTER_IMAGE_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  ...CLOUDROUTER_AI_SDK_REFERENCE_METADATA,
  description: 'SDKWork Image Open API SDK',
};

export const CLOUDROUTER_VIDEO_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  ...CLOUDROUTER_AI_SDK_REFERENCE_METADATA,
  description: 'SDKWork Video Open API SDK',
};

export const CLOUDROUTER_AUDIO_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  ...CLOUDROUTER_AI_SDK_REFERENCE_METADATA,
  description: 'SDKWork Audio Open API SDK',
};

export const CLOUDROUTER_DRIVE_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkDriveOpenClient',
  packageName: '@sdkwork-internal/drive-sdk-generated',
  version: '0.1.0',
  sdkType: 'drive',
  apiPrefix: DRIVE_OPEN_API_PREFIX,
  runtimeEnvName: 'VITE_SDKWORK_DRIVE_OPEN_API_BASE_URL',
  sourceDir: '../sdkwork-drive/sdks/sdkwork-drive-sdk/sdkwork-drive-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-drive-sdk-typescript-0.1.0.zip',
  description: 'SDKWork Drive Open API SDK',
};

export const CLOUDROUTER_FEEDS_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkFeedsOpenClient',
  packageName: '@sdkwork/feeds-sdk',
  version: '0.1.0',
  sdkType: 'feeds',
  apiPrefix: FEEDS_OPEN_API_PREFIX,
  runtimeEnvName: 'VITE_SDKWORK_FEEDS_OPEN_API_BASE_URL',
  sourceDir: '../sdkwork-feeds/sdks/sdkwork-feeds-sdk/sdkwork-feeds-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-feeds-sdk-typescript-0.1.0.zip',
  description: 'SDKWork Feeds Open API SDK',
};

export const CLOUDROUTER_KNOWLEDGEBASE_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  ...CLOUDROUTER_AI_SDK_REFERENCE_METADATA,
  description: 'SDKWork Knowledgebase Open API SDK',
};

export const CLOUDROUTER_MEMORY_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkMemoryOpenClient',
  packageName: '@sdkwork/memory-sdk',
  version: '0.1.0',
  sdkType: 'memory',
  apiPrefix: MEMORY_OPEN_API_PREFIX,
  runtimeEnvName: 'VITE_SDKWORK_MEMORY_OPEN_API_BASE_URL',
  sourceDir: '../sdkwork-memory/sdks/sdkwork-memory-sdk/openapi/memory-open-api.openapi.json',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-memory-sdk-typescript-0.1.0.zip',
  description: 'SDKWork Memory Open API SDK',
};

export const CLOUDROUTER_AGENT_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkAgentClient',
  packageName: '@sdkwork/agent-sdk',
  version: '0.1.0',
  sdkType: 'agent',
  apiPrefix: AGENT_OPEN_API_PREFIX,
  runtimeEnvName: 'VITE_SDKWORK_AGENT_OPEN_API_BASE_URL',
  sourceDir: '../sdkwork-kernel/sdks/sdkwork-agent-sdk/sdkwork-agent-sdk-typescript/src/index.ts',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-agent-sdk-typescript-0.1.0.zip',
  description: 'SDKWork Agent Open API SDK',
};

export const CLOUDROUTER_PAYMENT_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkPaymentClient',
  packageName: '@sdkwork/cloudrouter-payment-sdk',
  version: '0.1.0',
  sdkType: 'payment',
  apiPrefix: PAYMENT_API_PREFIX,
  runtimeEnvName: 'VITE_CLOUDROUTER_PAYMENT_API_BASE_URL',
  sourceDir: 'crates/sdkwork-cloudrouter-http/specs/payment-aggregate-openapi.json',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-cloudrouter-payment-sdk-typescript-0.1.0.zip',
  description: 'SDKWork Payment Open API SDK',
};

export const CLOUDROUTER_IAAS_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkCloudServicesClient',
  packageName: '@sdkwork/cloudrouter-cloud-services-sdk',
  version: '0.1.0',
  sdkType: 'iaas',
  apiPrefix: CLOUD_API_PREFIX,
  runtimeEnvName: 'VITE_CLOUDROUTER_CLOUD_API_BASE_URL',
  sourceDir: 'crates/sdkwork-cloudrouter-http/specs/cloud-services-openapi.json',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-cloudrouter-cloud-services-sdk-typescript-0.1.0.zip',
  description: 'SDKWork IaaS Open API SDK',
};

export const CLOUDROUTER_CLOUD_SERVICES_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  ...CLOUDROUTER_IAAS_OPEN_API_SDK_REFERENCE_METADATA,
  description: 'SDKWork S3-compatible cloud services API SDK',
};

export const CLOUDROUTER_PAAS_OPEN_API_SDK_REFERENCE_METADATA: CloudRouterGeneratedSdkMetadata = {
  name: 'SdkworkPaasClient',
  packageName: '@sdkwork/cloudrouter-paas-sdk',
  version: '0.1.0',
  sdkType: 'paas',
  apiPrefix: PAAS_API_PREFIX,
  runtimeEnvName: 'VITE_CLOUDROUTER_PAAS_API_BASE_URL',
  sourceDir: 'crates/sdkwork-cloudrouter-http/specs/paas-openapi.json',
  archiveLanguage: 'typescript',
  archiveName: 'sdkwork-cloudrouter-paas-sdk-typescript-0.1.0.zip',
  description: 'SDKWork PaaS Open API SDK',
};

export const SDK_SYSTEM_CONFIG = {
  'llm-open-api': CLOUDROUTER_LLM_OPEN_API_SDK_REFERENCE_METADATA,
  'image-open-api': CLOUDROUTER_IMAGE_OPEN_API_SDK_REFERENCE_METADATA,
  'video-open-api': CLOUDROUTER_VIDEO_OPEN_API_SDK_REFERENCE_METADATA,
  'audio-open-api': CLOUDROUTER_AUDIO_OPEN_API_SDK_REFERENCE_METADATA,
  'drive-open-api': CLOUDROUTER_DRIVE_OPEN_API_SDK_REFERENCE_METADATA,
  'feeds-open-api': CLOUDROUTER_FEEDS_OPEN_API_SDK_REFERENCE_METADATA,
  'knowledgebase-open-api': CLOUDROUTER_KNOWLEDGEBASE_OPEN_API_SDK_REFERENCE_METADATA,
  'memory-open-api': CLOUDROUTER_MEMORY_OPEN_API_SDK_REFERENCE_METADATA,
  'agent-open-api': CLOUDROUTER_AGENT_OPEN_API_SDK_REFERENCE_METADATA,
  'sdkwork-drive-open-api': CLOUDROUTER_DRIVE_OPEN_API_SDK_REFERENCE_METADATA,
  'sdkwork-drive.open': CLOUDROUTER_DRIVE_OPEN_API_SDK_REFERENCE_METADATA,
  'sdkwork-knowledgebase-open-api': CLOUDROUTER_KNOWLEDGEBASE_OPEN_API_SDK_REFERENCE_METADATA,
  'sdkwork-memory-open-api': CLOUDROUTER_MEMORY_OPEN_API_SDK_REFERENCE_METADATA,
  'sdkwork-agent-open-api': CLOUDROUTER_AGENT_OPEN_API_SDK_REFERENCE_METADATA,
  'payment-open-api': CLOUDROUTER_PAYMENT_OPEN_API_SDK_REFERENCE_METADATA,
  'iaas-open-api': CLOUDROUTER_IAAS_OPEN_API_SDK_REFERENCE_METADATA,
  'paas-open-api': CLOUDROUTER_PAAS_OPEN_API_SDK_REFERENCE_METADATA,
  'app-api': CLOUDROUTER_APP_SDK_REFERENCE_METADATA,
  'backend-api': CLOUDROUTER_BACKEND_SDK_REFERENCE_METADATA,
  gateway: CLOUDROUTER_LLM_OPEN_API_SDK_REFERENCE_METADATA,
  'cloud-services': CLOUDROUTER_IAAS_OPEN_API_SDK_REFERENCE_METADATA,
  'paas-api': CLOUDROUTER_PAAS_OPEN_API_SDK_REFERENCE_METADATA,
  'payment-aggregate': CLOUDROUTER_PAYMENT_OPEN_API_SDK_REFERENCE_METADATA,
  'voice-open-api': CLOUDROUTER_AUDIO_OPEN_API_SDK_REFERENCE_METADATA,
  app: CLOUDROUTER_APP_SDK_REFERENCE_METADATA,
  backend: CLOUDROUTER_BACKEND_SDK_REFERENCE_METADATA,
} as const satisfies Record<string, CloudRouterGeneratedSdkMetadata>;


export interface CloudRouterAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface CloudRouterBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkAppbaseAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export type CloudRouterAppSdkClient = SdkworkAppClient;
export type SdkworkAppbaseAppSdkClient = SdkworkAppbaseAppClient;

type CloudRouterSdkRuntimeHost = typeof globalThis & {
  __SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__?: CloudRouterAppSdkClient | null;
  __SDKWORK_APPBASE_APP_SDK_CLIENT__?: SdkworkAppbaseAppSdkClient | null;
};

type CloudRouterSdkClientWithHttp = {
  http: unknown;
};

type BrowserLocationWithReplace = {
  hash?: string;
  hostname?: string;
  pathname?: string;
  replace?: (url: string) => void;
  search?: string;
};

type BrowserWindowWithLocation = {
  location?: BrowserLocationWithReplace;
};

let appClient: CloudRouterAppSdkClient | null = null;
let appbaseAppClient: SdkworkAppbaseAppSdkClient | null = null;
let cloudRouterGlobalTokenManager: AuthTokenManager | null = null;
let cloudRouterSessionAuthRedirectTarget: string | null = null;

const entrySdkResetListeners = new Set<() => void>();

export function registerCloudRouterEntrySdkResetListener(listener: () => void): () => void {
  entrySdkResetListeners.add(listener);
  return () => {
    entrySdkResetListeners.delete(listener);
  };
}


export function getCloudRouterGlobalTokenManager(): AuthTokenManager {
  if (!cloudRouterGlobalTokenManager) {
    cloudRouterGlobalTokenManager = createTokenManager();
  }
  syncTokenManagerFromStoredSession(cloudRouterGlobalTokenManager);
  return cloudRouterGlobalTokenManager;
}

export function syncCloudRouterGlobalTokenManagerFromStoredSession(): void {
  if (cloudRouterGlobalTokenManager) {
    syncTokenManagerFromStoredSession(cloudRouterGlobalTokenManager);
  }
}

function resolveCloudRouterSessionAuthHandlerOptions() {
  return {
    captureRequestSession: () => readStoredAppSessionIdentity(),
    isRequestSessionCurrent: (capturedSession: unknown) =>
      isStoredAppSessionIdentityCurrent(capturedSession),
    clearSession: () => {
      clearStoredAppSessionToken();
    },
    readCurrentPath: () => readBrowserRequestPath(readBrowserWindow()),
    readEnv: readCloudRouterRuntimeEnv,
    redirectToLogin: () => {
      const browserWindow = readBrowserWindow();
      const location = browserWindow?.location;
      if (!location || typeof location.replace !== 'function') {
        return;
      }
      const pathname = normalizeBrowserLocationPathname(location.pathname);
      if (!isProtectedPortalPath(pathname)) {
        return;
      }
      const redirectTo = buildPortalAuthLoginRedirect({
        hash: location.hash,
        pathname,
        search: location.search,
      });
      if (cloudRouterSessionAuthRedirectTarget === redirectTo) {
        return;
      }
      cloudRouterSessionAuthRedirectTarget = redirectTo;
      location.replace(redirectTo);
    },
    resetClients: () => {
      resetCloudRouterSdkClients();
    },
    shouldRedirectOnUnauthorized: (pathname: string) => {
      if (pathname === '/auth' || pathname.startsWith('/auth/')) {
        return false;
      }
      return isProtectedPortalPath(pathname);
    },
  };
}

export function resetCloudRouterSdkSessionAuthRedirectState(): void {
  cloudRouterSessionAuthRedirectTarget = null;
  resetSdkworkSessionAuthRedirectState();
}

export function isCloudRouterSdkSessionAuthError(error: unknown): boolean {
  return isDefinitiveSessionAuthFailure(error) && isSdkworkSdkSessionAuthError(error);
}

/**
 * Whether the failure is positively a session-auth failure.
 *
 * The shared classifier is structural, but this portal fans a single page out
 * across several dependency backends (`deployments`, `appstore`). A response
 * that carries an explicit non-401 HTTP status — a 404 for a route that is not
 * deployed, a 403 for a permission the operator lacks, a 5xx from an offline
 * dependency — is a dependency failure and must degrade one card, never end the
 * operator's session. Only 401 (or an error carrying no HTTP status at all, such
 * as an envelope `code: "4010"`) can escalate.
 */
function isDefinitiveSessionAuthFailure(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || Array.isArray(error)) {
    return true;
  }
  const record = error as Record<string, unknown>;
  const rawStatus = record.httpStatus ?? record.status ?? record.statusCode;
  if (rawStatus === undefined || rawStatus === null || rawStatus === '') {
    return true;
  }
  const status = typeof rawStatus === 'number' ? rawStatus : Number.parseInt(String(rawStatus), 10);
  if (!Number.isFinite(status)) {
    return true;
  }
  return Math.trunc(status) === 401;
}

export function handleCloudRouterSdkSessionAuthError(error: unknown): boolean {
  if (!isDefinitiveSessionAuthFailure(error)) {
    return false;
  }
  return handleSdkworkSessionAuthUnauthorizedError(error, resolveCloudRouterSessionAuthHandlerOptions());
}

/**
 * Platform problem code the gateway returns when a well-formed token pair could
 * not be resolved to its IAM session.
 *
 * `40103` is "invalid or expired IAM session". The resolver also answers it
 * transiently for a freshly created session whose lazy authorization-snapshot
 * refresh lost a race to a concurrent request of the same session, so a retry
 * with the same pair resolves it. Any other auth code (a wrong password, a
 * revoked session) must keep the existing single-attempt behavior.
 */
const TRANSIENT_SESSION_RESOLUTION_CODES = new Set(['40103']);

function readSessionAuthProblemCode(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return '';
  }
  const problem = (error as { problem?: unknown }).problem;
  if (typeof problem !== 'object' || problem === null) {
    return '';
  }
  const code = (problem as { code?: unknown }).code;
  if (typeof code === 'number' && Number.isFinite(code)) {
    return String(Math.trunc(code));
  }
  return typeof code === 'string' ? code.trim() : '';
}

/**
 * Whether the request must not participate in session reuse.
 *
 * Credential-entry, anonymous and access-token-only calls do not carry a user
 * session, so a rejection is never a transient session-resolution failure.
 */
function isCredentialEntryRequest(options: unknown): boolean {
  if (typeof options !== 'object' || options === null) {
    return false;
  }
  const record = options as Record<string, unknown>;
  return record.skipAuth === true
    || record.accessTokenOnly === true
    || record.credentialEntryBootstrap === true;
}

/**
 * Whether a rejection may be retried once with the same credentials.
 *
 * A 401 is produced before the route handler runs, so the retry cannot replay a
 * command's side effects. Only the platform session-resolution code is retried:
 * every other authentication failure keeps its single-attempt semantics.
 */
export function isTransientSessionAuthRejection(error: unknown, options: unknown): boolean {
  if (isCredentialEntryRequest(options)) {
    return false;
  }
  if (!isCloudRouterSdkSessionAuthError(error)) {
    return false;
  }
  return TRANSIENT_SESSION_RESOLUTION_CODES.has(readSessionAuthProblemCode(error));
}

function hasRetryableUserSession(): boolean {
  const stored = loadStoredAppSessionToken();
  return Boolean(stored?.authToken && stored?.accessToken);
}

const SESSION_AUTH_RETRY_MARKER = Symbol.for('sdkwork.cloudrouter.sessionAuthRetryBoundary');

/**
 * Retries a transient session-resolution rejection once with the current
 * credentials before the shared boundary clears the session.
 *
 * A client fires its first authenticated batch in parallel right after login.
 * When the gateway transiently rejects one member of that batch, retrying it
 * keeps the freshly created session instead of routing the user back to the
 * login page; a genuinely invalid session rejects the retry too and still takes
 * the existing clear-and-redirect path.
 */
export function attachCloudRouterSdkSessionAuthRetryBoundary<
  TClient extends CloudRouterSdkClientWithHttp,
>(client: TClient): TClient {
  interface RetryHttp {
    request<TResponse>(path: string, options?: unknown): Promise<TResponse>;
    [SESSION_AUTH_RETRY_MARKER]?: boolean;
  }

  const http = client.http as RetryHttp | undefined;
  if (!http || typeof http.request !== 'function' || http[SESSION_AUTH_RETRY_MARKER]) {
    return client;
  }

  const originalRequest = http.request.bind(http);
  http.request = async <TResponse>(path: string, options?: unknown): Promise<TResponse> => {
    const capturedSession = readStoredAppSessionIdentity();
    try {
      return await originalRequest<TResponse>(path, options);
    } catch (error) {
      if (isCredentialEntryRequest(options)) {
        throw error;
      }
      const currentSession = readStoredAppSessionIdentity();
      // Another tab/login replaced the stored session while this request was
      // in flight. A 401 for the superseded pair says nothing about the new
      // session: retry once with the current credentials instead of letting
      // the outer boundary clear and redirect the session that just succeeded.
      const sessionSuperseded = capturedSession !== currentSession
        && currentSession !== undefined;
      if (sessionSuperseded && isCloudRouterSdkSessionAuthError(error)) {
        return originalRequest<TResponse>(path, options);
      }
      if (!hasRetryableUserSession() || !isTransientSessionAuthRejection(error, options)) {
        throw error;
      }
      return originalRequest<TResponse>(path, options);
    }
  };
  Object.defineProperty(http, SESSION_AUTH_RETRY_MARKER, {
    configurable: false,
    enumerable: false,
    value: true,
  });
  return client;
}

interface CloudRouterSdkSessionAuthBoundaryOptions {
  /**
   * Whether a `401` from this client may end the portal session.
   *
   * Only the portal's **own** platform clients opt in: their 401 means the
   * session pair the browser holds is invalid. A dependency client (Deploy,
   * Drive, IAM-app APIs on other deployments, …) can answer 401 because it does
   * not recognise this deployment's audience, even though the operator is still
   * signed in; escalating that to `clearSession()` + `location.replace(login)`
   * logs the operator out of a working session. Dependency failures therefore
   * propagate to the caller, which degrades the one feature that failed.
   */
  redirectOnUnauthorized?: boolean;
}

export function attachCloudRouterSdkSessionAuthBoundary<TClient extends CloudRouterSdkClientWithHttp>(
  client: TClient,
  options: CloudRouterSdkSessionAuthBoundaryOptions = {},
): TClient {
  // The retry layer sits inside the session-auth boundary: a transient
  // rejection is retried first, and only an unrecovered one reaches the shared
  // clear-and-redirect handler.
  const withRetry = attachCloudRouterSdkSessionAuthRetryBoundary(client);
  if (options.redirectOnUnauthorized !== true) {
    // Dependency surface: keep locale propagation and identity projection
    // sanitization, but never let its 401 clear the platform session.
    const withLocale = attachSdkworkSdkLocaleBoundary(
      withRetry as unknown as SdkworkSdkLocaleBoundaryClient,
    ) as unknown as TClient;
    return attachCloudRouterSdkProjectionSanitizationBoundary(withLocale) as unknown as TClient;
  }
  const withAuth = attachSdkworkSdkSessionAuthBoundary(
    withRetry as unknown as SdkworkSdkClientWithHttp,
    resolveCloudRouterSessionAuthHandlerOptions(),
  ) as unknown as TClient;
  // Locale propagation composes with the auth boundary on the same HTTP
  // transport so every Cloud Router SDK request carries the standard
  // `Accept-Language` header (`I18N_SPEC.md` §4/§10).
  const withLocale = attachSdkworkSdkLocaleBoundary(
    withAuth as unknown as SdkworkSdkLocaleBoundaryClient,
  ) as unknown as TClient;
  // Identity projection sanitization is the outermost transport layer:
  // no request dispatched through the portal SDK boundary may carry
  // `x-sdkwork-tenant-id` or the legacy `X-Tenant-Id`/`X-Platform`/
  // `X-User-Id` projection headers (API_SPEC §10.2 / SECURITY_SPEC §5.1,
  // 40001 surface classification) on any surface.
  return attachCloudRouterSdkProjectionSanitizationBoundary(withLocale) as unknown as TClient;
}

function attachCloudRouterSdkProjectionSanitizationBoundary<TClient extends CloudRouterSdkClientWithHttp>(
  client: TClient,
): TClient {
  interface ProjectionSanitizationHttp {
    request<TResponse>(path: string, options?: unknown): Promise<TResponse>;
    streamJson?<TResponse>(path: string, options?: unknown): AsyncIterable<TResponse>;
  }

  const http = client.http as ProjectionSanitizationHttp | undefined;
  if (!http || typeof http.request !== 'function') {
    return client;
  }

  const originalRequest = http.request.bind(http);
  http.request = async <TResponse>(path: string, options?: unknown): Promise<TResponse> =>
    originalRequest<TResponse>(path, sanitizeSdkHttpRequestOptions(path, options));

  if (typeof http.streamJson === 'function') {
    const originalStreamJson = http.streamJson.bind(http);
    http.streamJson = async function* <TResponse>(
      path: string,
      options?: unknown,
    ): AsyncIterable<TResponse> {
      yield* originalStreamJson<TResponse>(path, sanitizeSdkHttpRequestOptions(path, options));
    };
  }

  return client;
}

function readBrowserWindow(): BrowserWindowWithLocation | undefined {
  const candidate = globalThis as typeof globalThis & { window?: BrowserWindowWithLocation };
  return candidate.window;
}

function readBrowserRequestPath(
  browserWindow: BrowserWindowWithLocation | undefined,
): string | undefined {
  const pathname = browserWindow?.location?.pathname;
  const search = browserWindow?.location?.search;
  if (!pathname) {
    return undefined;
  }
  return `${normalizeBrowserLocationPathname(pathname)}${search ?? ''}`;
}


function normalizeBrowserLocationPathname(pathname: string | undefined): string {
  const normalized = pathname?.trim();
  if (!normalized) {
    return '/';
  }
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}


function buildAppConfig(options: CloudRouterAppSdkClientOptions): SdkworkAppConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.appBaseUrl ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_APP_API_BASE_URL') ?? APP_API_PREFIX,
      APP_API_PREFIX,
    ),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildAppbaseAppConfig(options: SdkworkAppbaseAppSdkClientOptions): SdkworkAppbaseAppConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      resolveRequiredAppbaseAppBaseUrl(options),
      APP_API_PREFIX,
    ),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

export function resolveRequiredAppbaseAppBaseUrl(options: SdkworkAppbaseAppSdkClientOptions): string {
  return options.appBaseUrl
    ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_APPBASE_APP_API_BASE_URL')
    ?? deriveDependencySurfaceBaseUrl('PORTAL_PUBLIC_SDK_BASE_URL', APP_API_PREFIX)
    ?? resolveSharedDependencySurfaceBaseUrl(APP_API_PREFIX)
    ?? APP_API_PREFIX;
}

function hasRuntimeOverrides(
  options: CloudRouterAppSdkClientOptions | SdkworkAppbaseAppSdkClientOptions,
): boolean {
  return Object.keys(options).length > 0;
}

function resolveCloudRouterSdkTokenManager(tokenManager: AuthTokenManager | undefined): AuthTokenManager {
  return tokenManager ?? getCloudRouterGlobalTokenManager();
}

function syncTokenManagerFromStoredSession(tokenManager: AuthTokenManager): void {
  const tokens = readStoredAuthTokens();
  if (tokens.authToken || tokens.accessToken || tokens.refreshToken) {
    tokenManager.setTokens(tokens);
    return;
  }
  tokenManager.clearTokens();
}

function readStoredAuthTokens(): AuthTokens {
  const stored = loadStoredAppSessionToken();
  const tokens: AuthTokens = {
    ...(stored?.accessToken ? { accessToken: stored.accessToken } : {}),
    ...(stored?.authToken ? { authToken: stored.authToken } : {}),
    ...(stored?.refreshToken ? { refreshToken: stored.refreshToken } : {}),
  };
  if (!tokens.accessToken) {
    const bootstrapAccessToken = readBootstrapAccessTokenFromProcessEnv();
    if (bootstrapAccessToken) {
      tokens.accessToken = bootstrapAccessToken;
    }
  }
  return tokens;
}

function deriveDependencySurfaceBaseUrl(rootEnvName: string, apiPrefix: string): string | undefined {
  const root = readCloudRouterRuntimeEnv(rootEnvName)?.replace(/\/+$/g, '');
  if (!root) {
    return undefined;
  }
  const prefix = apiPrefix.startsWith('/') ? apiPrefix : `/${apiPrefix}`;
  return `${root}${prefix}`;
}

function readInjectedAppSdkClient(): CloudRouterAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAppbaseAppSdkClient(): SdkworkAppbaseAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_APPBASE_APP_SDK_CLIENT__ ?? undefined;
}

subscribeStoredAppSessionChange(() => {
  syncCloudRouterGlobalTokenManagerFromStoredSession();
});



export function createCloudRouterAppSdkClient(options: CloudRouterAppSdkClientOptions = {}): CloudRouterAppSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAppClient(buildAppConfig(options)), {
    redirectOnUnauthorized: true,
  });
}

export function getCloudRouterAppSdkClient(options: CloudRouterAppSdkClientOptions = {}): CloudRouterAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createCloudRouterAppSdkClient(options);
  }
  const injected = readInjectedAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected, { redirectOnUnauthorized: true });
  }
  if (!appClient) {
    appClient = createCloudRouterAppSdkClient();
  }
  if (cloudRouterGlobalTokenManager) {
    syncTokenManagerFromStoredSession(cloudRouterGlobalTokenManager);
  }
  return appClient;
}

export function createSdkworkAppbaseAppSdkClient(
  options: SdkworkAppbaseAppSdkClientOptions = {},
): SdkworkAppbaseAppSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAppbaseAppClient(buildAppbaseAppConfig(options)));
}

export function getSdkworkAppbaseAppSdkClient(
  options: SdkworkAppbaseAppSdkClientOptions = {},
): SdkworkAppbaseAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAppbaseAppSdkClient(options);
  }
  const injected = readInjectedAppbaseAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!appbaseAppClient) {
    appbaseAppClient = createSdkworkAppbaseAppSdkClient();
  }
  if (cloudRouterGlobalTokenManager) {
    syncTokenManagerFromStoredSession(cloudRouterGlobalTokenManager);
  }
  return appbaseAppClient;
}

export function resetCloudRouterSdkClients(): void {
  appClient = null;
  appbaseAppClient = null;
  syncCloudRouterGlobalTokenManagerFromStoredSession();
  for (const listener of entrySdkResetListeners) {
    listener();
  }
}
