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
 * The server resolves the layered policy: the deployment floor (configuration),
 * the platform defaults, and the current environment's override. This service
 * only transports the document; merge and validation stay server-side.
 */
export type CorsResolvedOrigin = {
  origin: string;
  source: CorsOriginSource;
};

/**
 * Which contract the connected backend answered with.
 *
 * - `layered`: the Cloud Router admin API (deployment floor + defaults + the
 *   current environment's override).
 * - `flat`: the platform gateway's legacy edge document (`framework_cors_policy`
 *   row: one flat origin list for the deployment). Used while a deployment has
 *   not yet rolled out the layered API; the page then edits exactly what that
 *   edge enforces.
 */
/**
 * The stored-policy contract.
 *
 * `sdkwork-settings` owns one CORS document per deployment, so the console has
 * exactly one editing model. The former `layered`/`flat` split described two
 * backend implementations of the same endpoint and is gone.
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
  mode?: CorsSettingsMode;
  environment?: string;
  expectedVersion?: string;
  defaults: CorsLayerSettings;
  environmentOverride?: CorsLayerSettings;
  clearEnvironmentOverride?: boolean;
};

const ORIGIN_SOURCES: readonly CorsOriginSource[] = [
  'deployment',
  'policyDefault',
  'environment',
];

/**
 * Settings backend client used for the platform CORS policy.
 *
 * The policy belongs to `sdkwork-settings`, so this console reads and writes it
 * through that application's backend SDK. Cloud Router neither implements the
 * endpoint nor declares it.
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
  // Same-origin default: the console reaches the settings authority through the
  // module gateway that fronts every backend-api surface.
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
 * Parses the platform gateway's flat edge document.
 *
 * The stored policy is a single flat allowlist per deployment. This service
 * presents it as the defaults layer of the layered view, which is the shape the
 * console edits; the edge merges it with its static configuration floor.
 */
function parseStoredPolicy(policy: ApiRecord, environment: string): CorsSettings {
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
    appliedAt: typeof policy.updatedAt === 'string' ? policy.updatedAt : undefined,
  };
}

export async function fetchCorsSettings(environment?: string): Promise<CorsSettings> {
  const result = await backendClient().settings.system.cors.settings.retrieve({
    environment,
  });
  ensureSdkworkApiSuccess(result, 'Unable to load the platform CORS policy');
  return parseStoredPolicy(readApiRecord(result), environment ?? 'production');
}

export async function updateCorsSettings(input: CorsSettingsUpdate): Promise<CorsSettings> {
  const body = {
    allowAllOrigins: input.defaults.allowAllOrigins === true,
    allowedOrigins: input.defaults.allowedOrigins,
    allowCredentials: input.defaults.allowCredentials !== false,
  };
  const result = await backendClient().settings.system.cors.settings.update(body, {
    environment: input.environment,
  });
  ensureSdkworkApiSuccess(result, 'Unable to save the platform CORS policy');
  return parseStoredPolicy(readApiRecord(result), input.environment ?? 'production');
}
