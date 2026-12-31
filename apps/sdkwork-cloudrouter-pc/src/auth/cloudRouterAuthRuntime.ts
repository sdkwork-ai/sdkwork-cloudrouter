import type { SdkworkIamRuntimeAuthRuntimeLike } from '@sdkwork/auth-pc-react';
import {
  attachSdkProblem,
  getCloudRouterIamRuntimeComposition,
  getCloudRouterIamRuntime,
  getSdkworkAppbaseAppSdkClient,
  getCloudRouterMessagingVerificationService,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import type {
  IamCreateRegistrationInput,
  IamOauthPhoneBindingSessionCreateInput,
  IamOauthPhoneBindingVerificationCodeRequestInput,
  IamRefreshSessionInput,
} from '@sdkwork/iam-service';
import { appendCloudRouterOAuthTargetQuery } from './cloudRouterAuthConfig.ts';

const patchedIamTargetHttpClients = new WeakSet<object>();

/**
 * Makes every credential-entry request on a hosted OAuth page carry the
 * relying-party client id. The server then resolves that application's login
 * verification policy and SSO entry instead of CloudRouter's own.
 */
function ensureIamOAuthTargetQuery(): void {
  const clients = [
    getCloudRouterIamRuntimeComposition().appbaseApp,
    getSdkworkAppbaseAppSdkClient(),
  ];
  for (const client of clients) {
    const http = client?.http;
    if (!http || typeof http.request !== 'function' || patchedIamTargetHttpClients.has(http)) {
      continue;
    }
    const originalRequest = http.request.bind(http) as (
      path: string,
      options?: unknown,
    ) => Promise<unknown>;
    http.request = (async (path: string, options?: unknown) =>
      originalRequest(appendCloudRouterOAuthTargetQuery(path), options)) as typeof http.request;
    patchedIamTargetHttpClients.add(http);
  }
}

export function getCloudRouterAuthRuntime(): SdkworkIamRuntimeAuthRuntimeLike {
  ensureIamOAuthTargetQuery();
  const runtime = getCloudRouterIamRuntime();

  return {
    contextStore: runtime.contextStore,
    service: {
      auth: {
        passwordResetRequests: runtime.service.auth.passwordResetRequests,
        passwordResets: runtime.service.auth.passwordResets,
        registrations: {
          create: async (body) => {
            try {
              return await runtime.service.auth.registrations.create(
                toIamRegistrationInput(body),
              );
            } catch (error) {
              // `unwrapIamSdkResponse` rethrows a `ProblemDetail` as a bare
              // `Error(detail)`, so the numeric platform code (`40901` for a
              // taken account) is lost before the registration form renders
              // it. Keep the original problem reachable so the message can be
              // translated instead of collapsing into generic conflict copy.
              throw attachSdkProblem(toError(error), readSdkErrorProblem(error));
            }
          },
        },
        sessions: {
          ...runtime.service.auth.sessions,
          refresh: (body) => runtime.service.auth.sessions.refresh(
            toIamRefreshSessionInput(body),
          ),
        },
      },
      iam: runtime.service.iam,
      messaging: getCloudRouterMessagingVerificationService(),
      oauth: {
        ...runtime.service.oauth,
        deviceAuthorizations: {
          ...runtime.service.oauth.deviceAuthorizations,
          create: (payload = {}) => runtime.service.oauth.deviceAuthorizations.create(payload),
        },
        phoneBindingSessions: {
          ...runtime.service.oauth.phoneBindingSessions,
          create: (body) => runtime.service.oauth.phoneBindingSessions.create(
            toIamOauthPhoneBindingSessionCreateInput(body),
          ),
          verificationCodeRequests: {
            ...runtime.service.oauth.phoneBindingSessions.verificationCodeRequests,
            create: (body) => runtime.service.oauth.phoneBindingSessions
              .verificationCodeRequests.create(
                toIamOauthPhoneBindingVerificationCodeRequestInput(body),
              ),
          },
        },
      },
      system: runtime.service.system,
    },
    tokenStore: runtime.tokenStore,
  };
}

function toIamRegistrationInput(body: Record<string, unknown>): IamCreateRegistrationInput {
  const password = readRequiredString(body, 'password');
  // An email or phone registration derives the account name from the channel
  // target, so `username` is optional there; only the username channel requires
  // it. Requiring it unconditionally rejected a valid email registration in
  // this bridge before the request ever reached IAM.
  const username = readOptionalString(body, 'username')
    ?? readOptionalString(body, 'email')
    ?? readOptionalString(body, 'phone');
  if (!username) {
    throw new Error('username, email, or phone must be a non-empty string');
  }

  const confirmPassword = readOptionalString(body, 'confirmPassword') ?? password;
  const channel = readOptionalString(body, 'channel');
  const email = readOptionalString(body, 'email');
  const phone = readOptionalString(body, 'phone');
  const verificationCode = readOptionalString(body, 'verificationCode');
  const tenantId = readOptionalString(body, 'tenantId');
  // Account type and the enterprise display name are part of the same
  // registration command: dropping them here silently turned an enterprise
  // registration into a personal one before it reached IAM.
  const accountType = readOptionalString(body, 'accountType');
  const organizationName = readOptionalString(body, 'organizationName');

  return {
    ...(accountType ? { accountType } : {}),
    ...(channel ? { channel } : {}),
    confirmPassword,
    ...(email ? { email } : {}),
    ...(organizationName ? { organizationName } : {}),
    password,
    ...(phone ? { phone } : {}),
    ...(tenantId ? { tenantId } : {}),
    username,
    ...(verificationCode ? { verificationCode } : {}),
  } as IamCreateRegistrationInput;
}

function toIamOauthPhoneBindingSessionCreateInput(
  body: Record<string, unknown>,
): IamOauthPhoneBindingSessionCreateInput {
  const channel = readOptionalString(body, 'channel');
  const deviceId = readOptionalString(body, 'deviceId');
  const phone = readOptionalString(body, 'phone');
  const email = readOptionalString(body, 'email');
  const surfaceCode = readOptionalString(body, 'surfaceCode');
  return {
    continuationToken: readRequiredString(body, 'continuationToken'),
    verificationCode: readRequiredString(body, 'verificationCode'),
    ...(channel === 'email' || channel === 'phone' ? { channel } : {}),
    ...(deviceId ? { deviceId } : {}),
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    ...(surfaceCode ? { surfaceCode } : {}),
  };
}

function toIamOauthPhoneBindingVerificationCodeRequestInput(
  body: Record<string, unknown>,
): IamOauthPhoneBindingVerificationCodeRequestInput {
  const channel = readOptionalString(body, 'channel');
  const phone = readOptionalString(body, 'phone');
  const email = readOptionalString(body, 'email');
  return {
    continuationToken: readRequiredString(body, 'continuationToken'),
    ...(channel === 'email' || channel === 'phone' ? { channel } : {}),
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
  };
}

function toIamRefreshSessionInput(body: Record<string, unknown>): IamRefreshSessionInput {
  const refreshToken = body.refreshToken;
  if (refreshToken === undefined) {
    return {};
  }
  if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
    throw new Error('refreshToken must be a non-empty string');
  }
  return { refreshToken: refreshToken.trim() };
}

function readRequiredString(body: Record<string, unknown>, field: string): string {
  const value = body[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function readOptionalString(body: Record<string, unknown>, field: string): string | undefined {
  const value = body[field];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error ?? ''));
}

/**
 * Reads the `ProblemDetail` the generated SDK attached to an error before the
 * IAM adapter flattened it, ignoring any shape it does not recognize.
 */
function readSdkErrorProblem(error: unknown): Record<string, unknown> | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const problem = (error as { problem?: unknown }).problem;
  return problem && typeof problem === 'object' && !Array.isArray(problem)
    ? problem as Record<string, unknown>
    : undefined;
}
