import {
  createIamH5AppClient,
  createIamH5RuntimeService,
  type IamH5RuntimeService,
} from '@sdkwork/iam-h5-core';
import {
  createSdkworkIamH5AuthController,
  type SdkworkIamH5AuthController,
  type SdkworkIamH5VerificationCodeClient,
} from '@sdkwork/iam-h5-auth';
import {
  applyCloudRouterSessionTokens,
  clearCloudRouterSession,
  getCloudRouterTokenManager,
  readCloudRouterSession,
  writeCloudRouterSession,
} from '@sdkwork/cloudrouter-h5-core/session';
import { resolveCloudRouterAppApiBaseUrl } from '@sdkwork/cloudrouter-h5-core/console';
import { configureCloudRouterOrderWechatPaymentOAuth } from '@sdkwork/cloudrouter-h5-orders/runtime';

import { CREDENTIAL_ENTRY_BOOTSTRAP_GLOBAL } from '../oauth/appSession.js';
import {
  appendCloudRouterH5OAuthTargetQuery,
  resolveCloudRouterH5OAuthClientId,
} from '../oauth/oauthClientId.js';

export interface CloudRouterIamAuth {
  readonly controller: SdkworkIamH5AuthController;
  readonly runtime: IamH5RuntimeService;
}

export interface CreateCloudRouterIamAuthOptions {
  /**
   * Verification-code delivery port used by code login, registration, and
   * OAuth phone/email account association.
   *
   * The host that owns a messaging client injects it here. Without it, code
   * flows fail closed with an actionable error instead of silently pretending a
   * code was sent.
   */
  readonly verificationCodeClient?: SdkworkIamH5VerificationCodeClient;
  /** Invoked after the IAM service committed a successful session. */
  readonly onSessionCommitted?: () => void;
  /** Invoked after a committed session was cleared or rejected as invalid. */
  readonly onSessionCleared?: () => void;
}

/**
 * Reads the platform-injected credential-entry bootstrap Access-Token.
 *
 * The IAM app SDK client needs the application `Access-Token` before a user
 * session exists: the login endpoint identifies the application from it. The
 * Vite credential-entry plugin publishes it as a browser global; when it is
 * absent (e.g. a static preview) the IAM surface fails closed on the server.
 */
function readBootstrapAccessToken(): string | undefined {
  const value = (globalThis as Record<string, unknown>)[CREDENTIAL_ENTRY_BOOTSTRAP_GLOBAL];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

/**
 * Whether an IAM SDK error means the stored session credential itself is no
 * longer accepted (as opposed to a transient transport or server failure).
 */
function isSessionAuthFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as {
    code?: unknown;
    httpStatus?: unknown;
    status?: unknown;
    problem?: { code?: unknown; status?: unknown };
  };
  const status = typeof record.httpStatus === 'number'
    ? record.httpStatus
    : typeof record.status === 'number'
      ? record.status
      : typeof record.problem?.status === 'number'
        ? record.problem.status
        : 0;
  if (status === 401 || status === 403) return true;
  const problemCode = record.problem?.code;
  return problemCode === 40101
    || problemCode === 40102
    || problemCode === 40103
    || problemCode === '40101'
    || problemCode === '40102'
    || problemCode === '40103'
    || record.code === 'UNAUTHORIZED'
    || record.code === 'TOKEN_EXPIRED'
    || record.code === 'TOKEN_INVALID';
}

/**
 * Builds the IAM H5 runtime + auth controller over the generated IAM app SDK.
 *
 * This is the single login/session implementation for the H5 surface: the
 * shared `@sdkwork/iam-h5-auth` screens own the credential UI and the
 * `@sdkwork/iam-h5-core` runtime owns the IAM client. The host only bridges the
 * committed IAM session into the CloudRouter session store and shared
 * TokenManager so every CloudRouter SDK client picks up the same dual tokens.
 *
 * Two credential classes share the IAM service and must not overwrite each
 * other:
 * - credential-entry-bootstrap requests (`accessTokenOnly`) always carry the
 *   platform-injected public application token, even on reloads where a stored
 *   session exists or just expired;
 * - session requests carry the dual session tokens (`Access-Token` +
 *   `Authorization: Bearer`), hydrated from the H5 session store and refreshed
 *   when the IAM service commits a new session.
 */
export function createCloudRouterIamAuth(
  options: CreateCloudRouterIamAuthOptions = {},
): CloudRouterIamAuth {
  const storedSession = readCloudRouterSession();
  const bootstrapAccessToken = readBootstrapAccessToken();
  const resolvedBaseUrl = resolveCloudRouterAppApiBaseUrl();
  const baseUrl = resolvedBaseUrl
    || (typeof window === 'undefined' ? '' : window.location.origin);
  if (!baseUrl) {
    throw new Error('CloudRouter H5 IAM auth requires an app API base URL.');
  }

  // Dedicated session-token client. The IAM runtime's own client below stays
  // pinned to the public application bootstrap token for credential-entry
  // routes; this client carries the signed-in dual tokens for session routes.
  const sessionClient = createIamH5AppClient({ baseUrl });
  const sessionTokenManager = sessionClient.http.getTokenManager();
  const setSessionCredentials = (accessToken: string, authToken: string): void => {
    sessionTokenManager?.setAccessToken(accessToken);
    sessionTokenManager?.setAuthToken(authToken);
  };
  if (storedSession.authenticated && storedSession.accessToken && storedSession.authToken) {
    setSessionCredentials(storedSession.accessToken, storedSession.authToken);
  }
  let runtime: IamH5RuntimeService | null = null;

  const resetCredentialEntryCredentials = (): void => {
    const manager = runtime?.client.http.getTokenManager();
    if (!manager) return;
    manager.clearTokens();
    if (bootstrapAccessToken) {
      manager.setAccessToken(bootstrapAccessToken);
    }
  };

  const clearLocalSession = (): void => {
    clearCloudRouterSession();
    getCloudRouterTokenManager().clearTokens();
    const manager = sessionClient.http.getTokenManager();
    manager?.clearTokens();
    resetCredentialEntryCredentials();
    options.onSessionCleared?.();
  };

  const hasExpectedSessionTokens = (accessToken?: string, authToken?: string): boolean => {
    const current = sessionClient.http.getTokenManager()?.getTokens();
    const currentAccess = typeof current?.accessToken === 'string' ? current.accessToken : undefined;
    const currentAuth = typeof current?.authToken === 'string' ? current.authToken : undefined;
    if (!accessToken || !currentAccess || currentAccess !== accessToken) return false;
    if (authToken && currentAuth !== authToken) return false;
    return true;
  };

  runtime = createIamH5RuntimeService({
    baseUrl,
    // Credential-entry calls must use the injected public application token,
    // never a stored session token (a stale or another application's session
    // token is rejected by IAM with 40103).
    ...(bootstrapAccessToken ? { accessToken: bootstrapAccessToken } : {}),
    // The IAM service owns sign-out: clear both the CloudRouter session and the
    // shared TokenManager, then restore the credential-entry bootstrap token.
    clearSession: () => {
      clearLocalSession();
    },
    // IAM owns authentication; the host only mirrors the committed dual tokens
    // into the stores every CloudRouter SDK client already reads.
    commitSession: (iamSession) => {
      applyCloudRouterSessionTokens(
        iamSession.accessToken,
        iamSession.authToken,
        iamSession.expiresAt,
      );
      // Keep the account identity on the snapshot so the profile tab can show
      // the signed-in account instead of a generic placeholder.
      const subject = iamSession.user?.id ?? iamSession.sessionId;
      if (subject) {
        writeCloudRouterSession({ ...readCloudRouterSession(), subject });
      }
      setSessionCredentials(iamSession.accessToken, iamSession.authToken);
      // Committing a session must not replace the credential-entry client's
      // public application token.
      resetCredentialEntryCredentials();
      options.onSessionCommitted?.();
    },
  });

  // Route each IAM request to the client that owns its credential class:
  // access-token-only credential-entry calls use the bootstrap client, while
  // dual-token session calls use the session client.
  const iamRuntimeClient = runtime.client;
  const iamRuntimeService = runtime.service;
  const credentialEntryRequest = iamRuntimeClient.http.request.bind(iamRuntimeClient.http) as (
    path: string,
    options?: unknown,
  ) => Promise<unknown>;
  const sessionHttp = sessionClient.http;
  const sessionRequest = sessionHttp.request.bind(sessionHttp) as (
    path: string,
    options?: unknown,
  ) => Promise<unknown>;
  iamRuntimeClient.http.request = (async (path: string, options?: unknown) => {
    const requestPath = appendCloudRouterH5OAuthTargetQuery(path);
    const accessTokenOnly = typeof options === 'object'
      && options !== null
      && (options as { accessTokenOnly?: unknown }).accessTokenOnly === true;
    if (accessTokenOnly) {
      return credentialEntryRequest(requestPath, options);
    }
    const requestedAccessToken = sessionHttp.getTokenManager()?.getAccessToken();
    const requestedAuthToken = sessionHttp.getTokenManager()?.getAuthToken();
    try {
      return await sessionRequest(requestPath, options);
    } catch (error) {
      if (
        isSessionAuthFailure(error)
        && requestedAccessToken
        && hasExpectedSessionTokens(requestedAccessToken, requestedAuthToken)
      ) {
        clearLocalSession();
      }
      throw error;
    }
  }) as typeof iamRuntimeClient.http.request;

  // Validate a restored session against IAM; a stale token is cleared so the
  // UI falls back to anonymous credential-entry instead of looping on 40103.
  if (storedSession.authenticated && storedSession.accessToken && storedSession.authToken) {
    void iamRuntimeService.auth.sessions.current.retrieve().catch(() => undefined);
  }

  // The hosted authorize page runs on CloudRouter H5's origin and carries
  // CloudRouter's bootstrap credential, so the raw runtime read would resolve
  // the platform application's policy for every native client. On OAuth routes
  // resolve the relying party's deployed application instead; the tab keeps
  // that client id across the third-party provider callback round trip.
  const retrieveIamRuntime = iamRuntimeService.system.iam.runtime.retrieve.bind(
    iamRuntimeService.system.iam.runtime,
  );
  iamRuntimeService.system.iam.runtime.retrieve = async () => {
    const clientId = resolveCloudRouterH5OAuthClientId();
    if (!clientId) {
      return retrieveIamRuntime();
    }
    return iamRuntimeClient.http.request<Record<string, unknown>>(
      `/app/v3/api/system/iam/runtime?client_id=${encodeURIComponent(clientId)}`,
      { accessTokenOnly: true, method: 'GET', sdkworkUnwrapKind: 'item' },
    );
  };

  // The logged-in cashier's WeChat payment OAuth is a **dual-token** IAM app
  // API call. Do not attach the shared TokenManager to the IAM client here: the
  // client is also the credential-entry client, and a TokenManager without a
  // bootstrap Access-Token would shadow the public app token before sign-in.
  // The start below reads the committed dual tokens directly instead, and the
  // one cookie-bootstrap call travels through the host transport because the
  // generated SDK's fetch uses the browser default `same-origin` credentials.
  configureCloudRouterOrderWechatPaymentOAuth({
    async fetchAuthorizeUrl(redirect: string): Promise<string> {
      // The start endpoint answers with HttpOnly state/redirect/tenant cookies.
      // A cloud H5 page and its API gateway are same-site but cross-origin, so
      // those cookies would be dropped without `credentials: include`, and the
      // callback would fail with `context_missing`.
      const tokens = getCloudRouterTokenManager().getTokens();
      const startUrl = new URL('/app/v3/api/oauth/wechat/payment/start', baseUrl);
      startUrl.searchParams.set('redirect', redirect);
      const response = await fetch(startUrl.toString(), {
        cache: 'no-store',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(tokens.authToken ? { Authorization: `Bearer ${tokens.authToken}` } : {}),
          ...(tokens.accessToken ? { 'Access-Token': tokens.accessToken } : {}),
        },
      });
      if (!response.ok) {
        throw new Error(`IAM WeChat payment OAuth start failed (${response.status}).`);
      }
      const payload = (await response.json()) as {
        data?: { authorizeUrl?: string; item?: { authorizeUrl?: string } };
      };
      const authorizeUrl = (
        payload.data?.authorizeUrl ?? payload.data?.item?.authorizeUrl ?? ''
      ).trim();
      if (!/^https:\/\/open\.weixin\.qq\.com\/connect\/oauth2\/authorize\?/iu.test(authorizeUrl)) {
        throw new Error('IAM WeChat payment OAuth returned an unexpected authorize URL.');
      }
      return authorizeUrl;
    },
  });

  return {
    controller: createSdkworkIamH5AuthController({
      service: runtime.service,
      ...(options.verificationCodeClient
        ? { verificationCodeClient: options.verificationCodeClient }
        : {}),
    }),
    runtime,
  };
}
