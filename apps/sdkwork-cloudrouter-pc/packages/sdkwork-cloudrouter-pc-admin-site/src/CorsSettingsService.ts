import { createClient as createSettingsBackendClient } from '@sdkwork/settings-backend-sdk';
import {
  ensureSdkworkApiSuccess,
  readApiRecord,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import type {
  CorsLayerSettings,
  CorsOriginSource,
} from './CorsPolicyMerge';

/**
 * Platform CORS policy (`CORS_SPEC.md` §2 layer 3).
 *
 * `sdkwork-settings` owns this policy: it stores the document and exposes the
 * single management API. Edge hosts (the platform cloud gateway, the web
 * server, any standalone assembly host) enforce the stored row through the
 * framework `DynamicCorsPolicySource` SPI. This service only transports the
 * document; validation and persistence stay server-side.
 */
export type CorsResolvedOrigin = {
  origin: string;
  source: CorsOriginSource;
};

/**
 * The stored-policy contract.
 *
 * There is exactly one shape, because there is exactly one storage authority.
 * The former layered/flat split described two backends implementing the same
 * endpoint and is gone.
 */
export type CorsSettingsMode = 'stored';

export type CorsSettings = {
  mode: CorsSettingsMode;
  environment: string;
  productionLike: boolean;
  version: string;
  cacheTtlSeconds: number;
  effective: {
    allowAllOrigins: boolean;
    allowCredentials: boolean;
    allowedOrigins: string[];
  };
  origins: CorsResolvedOrigin[];
  deployment: CorsLayerSettings;
  defaults: CorsLayerSettings;
  environmentOverride?: CorsLayerSettings;
  environmentOptions: string[];
  appliedAt?: string;
};

export type CorsSettingsUpdate = {
  environment?: string;
  defaults: CorsLayerSettings;
};

const ORIGIN_SOURCES: readonly CorsOriginSource[] = [
  'deployment',
  'policyDefault',
  'environment',
];

/**
 * Settings backend client.
 *
 * The policy belongs to `sdkwork-settings`, so this console calls that
 * application's backend SDK. Cloud Router neither implements the endpoint nor
 * declares it.
 */
let settingsClient: ReturnType<typeof createSettingsBackendClient> | undefined;

function backendClient() {
  if (!settingsClient) {
    settingsClient = createSettingsBackendClient({
      baseUrl: settingsBackendBaseUrl(),
    });
  }
  return settingsClient;
}

function settingsBackendBaseUrl(): string {
  const configured = readRuntimeEnv('VITE_SDKWORK_SETTINGS_BACKEND_API_BASE_URL');
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  // Same-origin default: the console reaches every backend-api surface through
  // the module gateway that fronts them.
  return '/backend/v3/api';
}

function readRuntimeEnv(key: string): string | undefined {
  const bag = (import.meta as { env?: Record<string, string | undefined> }).env;
  const value = bag?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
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

function optionalBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function parseLayer(value: unknown): CorsLayerSettings {
  const record = asRecord(value);
  const layer: CorsLayerSettings = { allowedOrigins: stringArray(record.allowedOrigins) };
  const allowAllOrigins = optionalBoolean(record.allowAllOrigins);
  const allowCredentials = optionalBoolean(record.allowCredentials);
  if (allowAllOrigins !== undefined) {
    layer.allowAllOrigins = allowAllOrigins;
  }
  if (allowCredentials !== undefined) {
    layer.allowCredentials = allowCredentials;
  }
  return layer;
}

function parseOrigins(value: unknown): CorsResolvedOrigin[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry): CorsResolvedOrigin[] => {
    const record = asRecord(entry);
    const origin = typeof record.origin === 'string' ? record.origin : '';
    const source = record.source;
    if (!origin || typeof source !== 'string') {
      return [];
    }
    return [{
      origin,
      source: ORIGIN_SOURCES.includes(source as CorsOriginSource)
        ? (source as CorsOriginSource)
        : 'deployment',
    }];
  });
}

/**
 * Presents the stored policy as the console's editing model.
 *
 * The stored document is one allowlist for the deployment, so it becomes the
 * defaults layer with no environment override and no floor breakdown; the edge
 * unions it with the static configuration floor at request time.
 */
function parseStoredPolicy(value: unknown, environment: string): CorsSettings {
  const policy = asRecord(value);
  const allowedOrigins = stringArray(policy.allowedOrigins);
  const stored: CorsLayerSettings = {
    allowAllOrigins: policy.allowAllOrigins === true,
    allowCredentials: policy.allowCredentials !== false,
    allowedOrigins,
  };
  return {
    mode: 'stored',
    environment,
    productionLike: false,
    version: typeof policy.version === 'string' ? policy.version : String(policy.version ?? '0'),
    cacheTtlSeconds: 0,
    effective: {
      allowAllOrigins: stored.allowAllOrigins === true,
      allowCredentials: stored.allowCredentials !== false,
      allowedOrigins,
    },
    origins: allowedOrigins.map((origin) => ({ origin, source: 'policyDefault' })),
    deployment: { allowedOrigins: [] },
    defaults: stored,
    environmentOptions: [],
    appliedAt:
      typeof policy.updatedAt === 'string' && policy.updatedAt.length > 0
        ? policy.updatedAt
        : undefined,
  };
}

export async function fetchCorsSettings(environment?: string): Promise<CorsSettings> {
  const result = await backendClient().settings.system.cors.settings.retrieve(
    environment ? { environment } : undefined,
  );
  ensureSdkworkApiSuccess(result, 'Unable to load the platform CORS policy');
  return parseStoredPolicy(readApiRecord(result), environment ?? 'production');
}

export async function updateCorsSettings(input: CorsSettingsUpdate): Promise<CorsSettings> {
  const body = {
    allowAllOrigins: input.defaults.allowAllOrigins === true,
    allowedOrigins: input.defaults.allowedOrigins,
    allowCredentials: input.defaults.allowCredentials !== false,
  };
  const result = await backendClient().settings.system.cors.settings.update(
    body,
    input.environment ? { environment: input.environment } : undefined,
  );
  ensureSdkworkApiSuccess(result, 'Unable to save the platform CORS policy');
  return parseStoredPolicy(readApiRecord(result), input.environment ?? 'production');
}
