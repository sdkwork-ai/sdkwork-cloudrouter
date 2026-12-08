import { createClient, type SdkworkBackendClient } from '@sdkwork/settings-backend-sdk';
import {
  ensureSdkworkApiSuccess,
  readApiRecord,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  BACKEND_API_PREFIX,
  getCloudRouterGlobalTokenManager,
  normalizeGeneratedSdkBaseUrl,
} from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import { readCloudRouterRuntimeEnv } from '@sdkwork/cloudroutes-pc-commons/utils/env';

/**
 * Platform CORS policy (`CORS_SPEC.md` §2 layer 3).
 *
 * The policy belongs to `sdkwork-settings`: it owns the stored row and exposes
 * it through `GET/PATCH /backend/v3/api/settings/system/cors/settings`. Every
 * edge host (the platform gateway, the Cloud Router edge and its app/backend
 * APIs) reads that row, merges it onto the deployment's static allowlist and
 * applies it to the request that follows a save. The console only transports the
 * policy; merge and validation stay server-side.
 */
export type CorsSettings = {
  /** Lifecycle environment the stored row is scoped to. */
  environment: string;
  /** True for `staging` / `production`: `allowAllOrigins` is refused there. */
  productionLike: boolean;
  /** Monotonic row version; every save increments it. */
  version: string;
  /** When the stored row last changed (ISO timestamp). */
  appliedAt?: string;
  allowAllOrigins: boolean;
  allowCredentials: boolean;
  allowedOrigins: string[];
  allowedMethods: CorsMethod[];
  allowedHeaders: string[];
  exposeHeaders: string[];
  maxAgeSeconds?: number;
  allowPrivateNetwork: boolean;
};

export type CorsSettingsUpdate = {
  allowAllOrigins: boolean;
  allowCredentials: boolean;
  allowedOrigins: string[];
  allowedMethods: CorsMethod[];
  allowedHeaders: string[];
  exposeHeaders: string[];
  maxAgeSeconds?: number;
  allowPrivateNetwork: boolean;
  /** The version this edit is based on (optimistic concurrency). */
  expectedVersion?: string;
};

/** Methods the browser preflight may name (RFC 9110 + CORS). */
export type CorsMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS';

const CORS_METHODS: readonly CorsMethod[] = [
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
];

function isCorsMethod(value: string): value is CorsMethod {
  return (CORS_METHODS as readonly string[]).includes(value);
}

let settingsClient: SdkworkBackendClient | undefined;

/**
 * Settings backend client.
 *
 * The generated backend SDK refuses to dispatch a non-open-api request without
 * an `Access-Token`, so the client must be created with the same global
 * app-session token manager every other backend SDK family receives. Creating it
 * with only `baseUrl` made the page throw
 * `non-open-api request requires Access-Token before request dispatch` before a
 * single byte left the browser.
 */
function backendClient(): SdkworkBackendClient {
  if (!settingsClient) {
    settingsClient = createClient({
      baseUrl: settingsBackendBaseUrl(),
      platform: 'web-admin',
      tokenManager: getCloudRouterGlobalTokenManager(),
    });
  }
  return settingsClient;
}

/**
 * Same backend surface as every other console SDK (`/backend/v3/api`, or the
 * deployment's absolute API origin in the cloud profile). A settings-specific
 * variable is intentionally not invented: the module gateway routes
 * `/backend/v3/api/settings/*` to the settings application.
 */
function settingsBackendBaseUrl(): string {
  const configured =
    readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL') ?? BACKEND_API_PREFIX;
  return normalizeGeneratedSdkBaseUrl(configured, BACKEND_API_PREFIX);
}

/**
 * The deployment lifecycle as the browser knows it.
 *
 * Sent explicitly when available so the row the console edits is the row this
 * deployment serves; omitted otherwise, and the server then resolves its own
 * `SDKWORK_ENVIRONMENT` projection.
 */
function consoleEnvironment(): string | undefined {
  const runtime = readCloudRouterRuntimeEnv('SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT');
  if (runtime) {
    return runtime;
  }
  const buildTime = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT;
  const trimmed = buildTime?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function isProductionLike(environment: string | undefined): boolean {
  return environment === 'production' || environment === 'staging';
}

function asRecord(value: unknown): ApiRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as ApiRecord)
    : {};
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
    : [];
}

function toCorsSettings(policy: ApiRecord, environment: string | undefined): CorsSettings {
  const resolvedEnvironment =
    typeof policy.environment === 'string' && policy.environment.trim().length > 0
      ? policy.environment
      : environment ?? 'production';
  return {
    environment: resolvedEnvironment,
    productionLike: isProductionLike(resolvedEnvironment),
    version: typeof policy.version === 'string' ? policy.version : String(policy.version ?? '0'),
    appliedAt: typeof policy.updatedAt === 'string' ? policy.updatedAt : undefined,
    allowAllOrigins: policy.allowAllOrigins === true,
    allowCredentials: policy.allowCredentials !== false,
    allowedOrigins: stringArray(policy.allowedOrigins),
    allowedMethods: stringArray(policy.allowedMethods)
      .map((method) => method.toUpperCase())
      .filter(isCorsMethod),
    allowedHeaders: stringArray(policy.allowedHeaders),
    exposeHeaders: stringArray(policy.exposeHeaders),
    maxAgeSeconds:
      typeof policy.maxAgeSeconds === 'number' && policy.maxAgeSeconds >= 0
        ? policy.maxAgeSeconds
        : undefined,
    allowPrivateNetwork: policy.allowPrivateNetwork === true,
  };
}

export async function fetchCorsSettings(): Promise<CorsSettings> {
  const environment = consoleEnvironment();
  const result = await backendClient().settings.system.cors.settings.retrieve(
    environment ? { environment } : {},
  );
  ensureSdkworkApiSuccess(result, 'Unable to load the platform CORS policy');
  return toCorsSettings(readApiRecord(result), environment);
}

export async function updateCorsSettings(input: CorsSettingsUpdate): Promise<CorsSettings> {
  const environment = consoleEnvironment();
  const result = await backendClient().settings.system.cors.settings.update(
    {
      allowAllOrigins: input.allowAllOrigins === true,
      allowedOrigins: input.allowedOrigins,
      allowCredentials: input.allowCredentials !== false,
      allowedMethods: input.allowedMethods,
      allowedHeaders: input.allowedHeaders,
      exposeHeaders: input.exposeHeaders,
      maxAgeSeconds: input.maxAgeSeconds ?? null,
      allowPrivateNetwork: input.allowPrivateNetwork === true,
      expectedVersion: input.expectedVersion,
    },
    environment ? { environment } : {},
  );
  ensureSdkworkApiSuccess(result, 'Unable to save the platform CORS policy');
  return toCorsSettings(readApiRecord(result), environment);
}
