import {
  type SdkworkAuthRuntimeConfig,
  type SdkworkAuthVerificationPolicyConfig,
} from '@sdkwork/auth-pc-react';
import { useEffect, useState } from 'react';
import {
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  fetchCloudRouterAuthRuntimeSettings,
  fetchCloudRouterIamRuntimeSettings,
} from './cloudRouterAuthSettingsService.ts';

type LoginMethod = NonNullable<SdkworkAuthRuntimeConfig['loginMethods']>[number];
type RegisterMethod = NonNullable<SdkworkAuthRuntimeConfig['registerMethods']>[number];
type RecoveryMethod = NonNullable<SdkworkAuthRuntimeConfig['recoveryMethods']>[number];
type LeftRailMode = NonNullable<SdkworkAuthRuntimeConfig['leftRailMode']>;
type OAuthProviderRegion = NonNullable<SdkworkAuthRuntimeConfig['oauthProviderRegion']>;
type BackendQrLoginType = 'web' | 'official' | 'mini';

const LOGIN_METHODS = ['password', 'emailCode', 'phoneCode', 'sessionBridge'] as const satisfies readonly LoginMethod[];
const REGISTER_METHODS = ['username', 'email', 'phone'] as const satisfies readonly RegisterMethod[];
const RECOVERY_METHODS = ['email', 'phone'] as const satisfies readonly RecoveryMethod[];
const LEFT_RAIL_MODES = ['auto', 'highlights-only', 'qr-only'] as const satisfies readonly LeftRailMode[];
const OAUTH_REGIONS = ['mainland', 'overseas'] as const satisfies readonly OAuthProviderRegion[];
const BACKEND_QR_LOGIN_TYPES = ['web', 'official', 'mini'] as const satisfies readonly BackendQrLoginType[];

export const DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG: SdkworkAuthRuntimeConfig = {
  // A runtime document that cannot be read must not advertise an account type
  // the deployment may have switched off; the read model below fills this from
  // the saved policy. Both account types default to open because the platform
  // default policy opens them, and the registration endpoint still enforces the
  // saved policy on submit.
  accountScopePolicy: {
    personalLoginEnabled: true,
    enterpriseLoginEnabled: true,
    personalRegistrationEnabled: true,
    enterpriseRegistrationEnabled: true,
  },
  leftRailMode: 'highlights-only',
  loginMethods: ['password'],
  oauthLoginEnabled: false,
  oauthProviders: [],
  qrLoginEnabled: true,
  // Registration is part of the product's default sign-in experience. The
  // saved settings still override this list the moment they load, and the IAM
  // registration endpoint enforces the saved policy, so a first paint (or a
  // failed settings read) must not silently remove the only way to create an
  // account. Hiding it behind a closed default made a transient read failure
  // indistinguishable from "registration disabled by the operator".
  recoveryMethods: ['email', 'phone'],
  registerMethods: ['username', 'email', 'phone'],
  verificationPolicy: {
    emailCodeLoginEnabled: false,
    emailRegistrationVerificationRequired: false,
    phoneCodeLoginEnabled: false,
    phoneRegistrationVerificationRequired: false,
  },
};

/**
 * Reads the relying-party client id from a hosted OAuth authorize search.
 * @param search - the route's query string, with or without a leading `?`.
 * @returns the trimmed client id, or undefined for non-OAuth or blank input.
 */
export function resolveCloudRouterAuthClientId(search: string): string | undefined {
  const value = new URLSearchParams(search).get('client_id')?.trim();
  return value || undefined;
}

/** Whether a CloudRouter route belongs to the hosted OAuth flow. */
export function isCloudRouterOAuthLocation(pathname: string): boolean {
  return pathname === '/iam/oauth/authorize'
    || pathname === '/iam/v3/oauth/authorize'
    || pathname.startsWith('/oauth/');
}

/**
 * Keeps the authorizing client id across a third-party login round-trip.
 *
 * The provider callback URL carries only the pending authorization state id;
 * the tab remembers the relying party so the callback also reads that
 * application's login-verification policy. Account-surface routes ignore the
 * remembered value so they never inherit an unrelated OAuth client.
 */
export function resolveCloudRouterAuthClientIdForLocation(input: {
  pathname: string;
  search: string;
  storedClientId?: string;
}): string | undefined {
  const fromSearch = resolveCloudRouterAuthClientId(input.search);
  if (fromSearch) {
    return fromSearch;
  }
  if (!isCloudRouterOAuthLocation(input.pathname)) {
    return undefined;
  }
  const stored = input.storedClientId?.trim();
  return stored || undefined;
}

export const CLOUD_ROUTER_OAUTH_CLIENT_ID_STORAGE_KEY = 'sdkwork.cloudrouter.oauth.clientId';

/** Reads the current tab's OAuth relying party for browser-side request enrichment. */
export function resolveCloudRouterAuthClientIdForRequest(): string | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  if (!isCloudRouterOAuthLocation(window.location.pathname)) {
    return undefined;
  }
  let storedClientId: string | undefined;
  try {
    storedClientId = window.sessionStorage.getItem(CLOUD_ROUTER_OAUTH_CLIENT_ID_STORAGE_KEY)
      ?? undefined;
  } catch {
    storedClientId = undefined;
  }
  return resolveCloudRouterAuthClientIdForLocation({
    pathname: window.location.pathname,
    search: window.location.search,
    storedClientId,
  });
}

/**
 * Adds the target OAuth application to credential-entry IAM requests so the
 * server enforces that application's policy, not only renders it. Other
 * application API calls keep their normal CloudRouter credential context.
 */
export function appendCloudRouterOAuthTargetQuery(path: string): string {
  if (
    !path.startsWith('/app/v3/api/auth/')
    && !path.startsWith('/app/v3/api/oauth/')
    && path !== '/app/v3/api/system/iam/verification_policy'
  ) {
    return path;
  }
  if (/(?:^|[?&])(?:oauth_client_id|client_id)=/.test(path)) {
    return path;
  }
  const clientId = resolveCloudRouterAuthClientIdForRequest();
  if (!clientId) {
    return path;
  }
  return `${path}${path.includes('?') ? '&' : '?'}oauth_client_id=${encodeURIComponent(clientId)}`;
}

export function useCloudRouterAuthRuntimeConfig(clientId?: string): SdkworkAuthRuntimeConfig {
  const [runtimeConfig, setRuntimeConfig] = useState(DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG);

  useEffect(() => {
    let cancelled = false;

    fetchCloudRouterAuthRuntimeConfig(clientId)
      .then((config) => {
        if (!cancelled) {
          setRuntimeConfig(config);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRuntimeConfig(DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return runtimeConfig;
}

export async function fetchCloudRouterAuthRuntimeConfig(
  clientId?: string,
): Promise<SdkworkAuthRuntimeConfig> {
  const [settings, iamRuntime] = await Promise.all([
    fetchCloudRouterAuthRuntimeSettings(),
    fetchCloudRouterIamRuntimeSettings(clientId).catch(() => undefined),
  ]);
  return mergeCloudRouterAuthLoginEntry(
    mergeCloudRouterAuthRuntimeConfig(settings),
    iamRuntime,
  );
}

/**
 * Applies IAM's server-resolved login entry and account-scope policy to the
 * CloudRouter auth document.
 *
 * The legacy CloudRouter auth runtime document has no SSO state. When IAM is
 * reachable and returns `auth.loginEntry` or `accountScopePolicy`, those server
 * values are authoritative; when they are absent (older IAM server) the
 * existing local login behaviour is preserved.
 */
export function mergeCloudRouterAuthLoginEntry(
  config: SdkworkAuthRuntimeConfig,
  iamRuntime: ApiRecord | undefined,
): SdkworkAuthRuntimeConfig {
  if (!iamRuntime) {
    return config;
  }
  const unwrapped = isRecord(iamRuntime.data) ? iamRuntime.data : iamRuntime;
  const auth = isRecord(unwrapped.auth) ? unwrapped.auth : unwrapped;
  let next = config;
  const rawAccountScopePolicy = isRecord(unwrapped.accountScopePolicy)
    ? unwrapped.accountScopePolicy
    : isRecord(auth.accountScopePolicy)
      ? auth.accountScopePolicy
      : undefined;
  if (rawAccountScopePolicy) {
    try {
      next = { ...next, accountScopePolicy: readAccountScopePolicy(rawAccountScopePolicy) };
    } catch {
      // Keep the deployment's legacy policy when the IAM document is malformed;
      // a transient read error must not make the login surface unusable.
    }
  }
  const raw = auth.loginEntry;
  if (!isRecord(raw)) {
    return next;
  }
  const state = raw.state;
  if (state !== 'LOCAL' && state !== 'SSO' && state !== 'UNAVAILABLE') {
    return next;
  }
  const loginEntry: NonNullable<SdkworkAuthRuntimeConfig['loginEntry']> = { state };
  for (const key of [
    'policyRevision',
    'ssoAuthorityId',
    'ssoAuthorityRevision',
    'ssoLoginOrigin',
  ] as const) {
    const value = raw[key];
    if (typeof value === 'string') {
      loginEntry[key] = value;
    }
  }
  return { ...next, loginEntry };
}

export function mergeCloudRouterAuthRuntimeConfig(record: ApiRecord): SdkworkAuthRuntimeConfig {
  // Validate the field eagerly so a malformed value fails the whole read
  // (instead of silently rendering defaults) but keep it out of the runtime
  // config: `SdkworkAuthRuntimeConfig` has no QR-login-type member.
  readRequiredEnum(
    record,
    'qrLoginType',
    BACKEND_QR_LOGIN_TYPES,
    'Auth qrLoginType is required',
    'Unsupported auth qrLoginType',
  );
  // Read once: the previous inline double-call parsed the same field twice, so
  // a value that passed the first check could be re-parsed by a second one.
  const oauthProviderRegion = readOptionalEnum(
    record,
    'oauthRegion',
    OAUTH_REGIONS,
    'Unsupported auth oauthRegion',
  );

  return {
    ...DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG,
    accountScopePolicy: readAccountScopePolicy(record.accountScopePolicy),
    leftRailMode: readRequiredEnum(record, 'leftRailMode', LEFT_RAIL_MODES, 'Auth leftRailMode is required', 'Unsupported auth leftRailMode'),
    loginMethods: readRequiredEnumArray(record, 'loginMethods', LOGIN_METHODS, 'Auth loginMethods are required', 'Unsupported auth loginMethods'),
    oauthLoginEnabled: readRequiredBoolean(record, 'oauthLoginEnabled', 'Auth oauthLoginEnabled flag is required'),
    oauthProviders: readRequiredProviderArray(record, 'oauthProviders', 'Auth oauthProviders are required'),
    ...(oauthProviderRegion === undefined ? {} : { oauthProviderRegion }),
    qrLoginEnabled: readRequiredBoolean(record, 'qrLoginEnabled', 'Auth qrLoginEnabled flag is required'),
    recoveryMethods: readRequiredEnumArray(record, 'recoveryMethods', RECOVERY_METHODS, 'Auth recoveryMethods are required', 'Unsupported auth recoveryMethods', true),
    registerMethods: readRequiredEnumArray(record, 'registerMethods', REGISTER_METHODS, 'Auth registerMethods are required', 'Unsupported auth registerMethods', true),
    verificationPolicy: readVerificationPolicy(record.verificationPolicy),
  };
}

/**
 * Reads the personal/enterprise switches from the runtime document.
 *
 * The four fields are authoritative once the deployment saved its policy, so a
 * malformed value fails the whole read instead of silently rendering the
 * closed default: a login page that shows an account type the server refuses
 * is worse than an explicit load error.
 */
function readAccountScopePolicy(value: unknown) {
  if (!isRecord(value)) {
    throw new Error('Auth accountScopePolicy is required');
  }
  return {
    personalLoginEnabled: readRequiredBoolean(value, 'personalLoginEnabled', 'Auth personalLoginEnabled flag is required'),
    enterpriseLoginEnabled: readRequiredBoolean(value, 'enterpriseLoginEnabled', 'Auth enterpriseLoginEnabled flag is required'),
    personalRegistrationEnabled: readRequiredBoolean(value, 'personalRegistrationEnabled', 'Auth personalRegistrationEnabled flag is required'),
    enterpriseRegistrationEnabled: readRequiredBoolean(value, 'enterpriseRegistrationEnabled', 'Auth enterpriseRegistrationEnabled flag is required'),
  };
}

function readVerificationPolicy(value: unknown): SdkworkAuthVerificationPolicyConfig {
  if (!isRecord(value)) {
    throw new Error('Auth verificationPolicy is required');
  }
  return {
    emailCodeLoginEnabled: readRequiredBoolean(value, 'emailCodeLoginEnabled', 'Auth emailCodeLoginEnabled flag is required'),
    emailRegistrationVerificationRequired: readRequiredBoolean(value, 'emailRegistrationVerificationRequired', 'Auth emailRegistrationVerificationRequired flag is required'),
    phoneCodeLoginEnabled: readRequiredBoolean(value, 'phoneCodeLoginEnabled', 'Auth phoneCodeLoginEnabled flag is required'),
    phoneRegistrationVerificationRequired: readRequiredBoolean(value, 'phoneRegistrationVerificationRequired', 'Auth phoneRegistrationVerificationRequired flag is required'),
  };
}

function readRequiredBoolean(record: ApiRecord, key: string, message: string): boolean {
  const value = record[key];
  if (typeof value !== 'boolean') {
    throw new Error(message);
  }
  return value;
}

function readRequiredEnum<T extends string>(
  record: ApiRecord,
  key: string,
  allowed: readonly T[],
  missingMessage: string,
  unsupportedPrefix: string,
): T {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(missingMessage);
  }
  const normalized = value.trim();
  if ((allowed as readonly string[]).includes(normalized)) {
    return normalized as T;
  }
  throw new Error(`${unsupportedPrefix}: ${normalized}`);
}

function readOptionalEnum<T extends string>(
  record: ApiRecord,
  key: string,
  allowed: readonly T[],
  unsupportedPrefix: string,
): T | undefined {
  const value = record[key];
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(`${unsupportedPrefix}: ${String(value)}`);
  }
  const normalized = value.trim();
  if ((allowed as readonly string[]).includes(normalized)) {
    return normalized as T;
  }
  throw new Error(`${unsupportedPrefix}: ${normalized}`);
}

function readRequiredEnumArray<T extends string>(
  record: ApiRecord,
  key: string,
  allowed: readonly T[],
  missingMessage: string,
  unsupportedPrefix: string,
  allowEmpty = false,
): T[] {
  const values = record[key];
  if (!Array.isArray(values) || (values.length === 0 && !allowEmpty)) {
    throw new Error(missingMessage);
  }
  const allowedValues = new Set<string>(allowed);
  const normalized = values.map((item) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw new Error(`${unsupportedPrefix}: ${String(item)}`);
    }
    const value = item.trim();
    if (!allowedValues.has(value)) {
      throw new Error(`${unsupportedPrefix}: ${value}`);
    }
    return value as T;
  });
  return [...new Set(normalized)];
}

function readRequiredProviderArray(record: ApiRecord, key: string, missingMessage: string): string[] {
  const values = record[key];
  if (!Array.isArray(values)) {
    throw new Error(missingMessage);
  }
  return values.map((item) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw new Error('Auth oauth provider is invalid');
    }
    const value = item.trim();
    if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length > 64) {
      throw new Error(`Auth oauth provider is invalid: ${value}`);
    }
    return value;
  });
}

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
