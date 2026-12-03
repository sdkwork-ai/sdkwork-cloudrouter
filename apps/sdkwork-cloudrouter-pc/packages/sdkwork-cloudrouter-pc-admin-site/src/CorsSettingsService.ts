import { getCloudRouterBackendSdkClient } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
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
 * The single CORS settings contract.
 *
 * There is exactly one shape: the layered document (deployment floor, platform
 * defaults, and the current environment's override). The former `flat` variant
 * described a second backend implementation of the same endpoint and is gone;
 * a response that is not layered now fails loudly instead of being silently
 * coerced into a different editing model.
 */
export type CorsSettingsMode = 'layered';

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

function backendClient() {
  const client = getCloudRouterBackendSdkClient();
  if (!client?.http) {
    throw new Error('Cloud Router backend client is not configured');
  }
  return client;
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

function parseSettings(value: unknown): CorsSettings {
  return parseLayeredSettings(asRecord(value));
}

function parseLayeredSettings(record: ApiRecord): CorsSettings {
  const effective = asRecord(record.effective);
  const environmentOptions = stringArray(record.environmentOptions);
  return {
    mode: 'layered',
    environment: typeof record.environment === 'string' ? record.environment : 'production',
    productionLike: record.productionLike === true,
    version: typeof record.version === 'string' ? record.version : String(record.version ?? '0'),
    cacheTtlSeconds:
      typeof record.cacheTtlSeconds === 'number' ? record.cacheTtlSeconds : 15,
    effective: {
      allowAllOrigins: effective.allowAllOrigins === true,
      allowCredentials: effective.allowCredentials !== false,
      allowedOrigins: stringArray(effective.allowedOrigins),
    },
    origins: parseOrigins(record.origins),
    deployment: parseLayer(record.deployment),
    defaults: parseLayer(record.defaults),
    environmentOverride:
      record.environmentOverride === undefined || record.environmentOverride === null
        ? undefined
        : parseLayer(record.environmentOverride),
    environmentOptions,
    appliedAt:
      typeof record.appliedAt === 'string' && record.appliedAt.length > 0
        ? record.appliedAt
        : undefined,
  };
}

export async function fetchCorsSettings(environment?: string): Promise<CorsSettings> {
  const result = await backendClient().system.cors.settings.retrieve(
    environment ? { environment } : undefined,
  );
  ensureSdkworkApiSuccess(result, 'Unable to load the platform CORS policy');
  return parseSettings(readApiRecord(result));
}

export async function updateCorsSettings(input: CorsSettingsUpdate): Promise<CorsSettings> {
  const body: CorsSettingsUpdate = {
    defaults: input.defaults,
  };
  if (input.environment) {
    body.environment = input.environment;
  }
  if (input.expectedVersion !== undefined) {
    body.expectedVersion = input.expectedVersion;
  }
  if (input.clearEnvironmentOverride) {
    body.clearEnvironmentOverride = true;
  } else if (input.environmentOverride) {
    body.environmentOverride = input.environmentOverride;
  }
  const result = await backendClient().system.cors.settings.update(body);
  ensureSdkworkApiSuccess(result, 'Unable to save the platform CORS policy');
  return parseSettings(readApiRecord(result));
}
