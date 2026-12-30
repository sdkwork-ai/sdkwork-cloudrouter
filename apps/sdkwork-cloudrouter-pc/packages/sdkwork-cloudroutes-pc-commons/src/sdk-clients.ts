import {
  allowedAuthProjectionBodySelectorKeysForPath,
  allowedAuthProjectionQuerySelectorKeysForPath,
  omitAuthProjectionBody,
  omitAuthProjectionHeaders,
  omitAuthProjectionQuery,
} from './auth-projection.ts';
import { createTokenManager, type AuthTokenManager, type AuthTokens } from '@sdkwork/sdk-common';
import { SdkworkAppClient, type SdkworkAppConfig } from '@sdkwork/cloudrouter-app-sdk';
export type {
  OfficialPricingCatalogResponse,
  OfficialPricingFormula,
  OfficialPricingGroupFacet,
  OfficialPricingMeterFacet,
  OfficialPricingRate,
  OfficialPricingRateCondition,
  OfficialPricingRateTier,
  OfficialPricingRegionFacet,
  OfficialPricingValueFacet,
} from '@sdkwork/cloudrouter-app-sdk';
import { SdkworkBackendClient, type SdkworkBackendConfig } from '@sdkwork/cloudrouter-backend-sdk';
import {
  createDriveAdminStorageClient,
  operations as driveAdminStorageOperations,
  sdkMetadata as driveAdminStorageSdkMetadata,
} from '@sdkwork/drive-admin-storage-sdk';
import {
  createGeneratedDriveBackendClient,
  operations as driveBackendOperations,
  sdkMetadata as driveBackendSdkMetadata,
} from '@sdkwork/drive-backend-sdk';
import {
  createClient as createKnowledgebaseBackendClient,
  type SdkworkKnowledgebaseBackendClient,
} from '@sdkwork/knowledgebase-backend-sdk';
import {
  DriveAdminStorageSdkError,
  DriveBackendSdkError,
  type DriveAdminStorageSdkClient,
  type DriveAdminStorageSdkRequest,
  type DriveBackendSdkClient,
  type DriveBackendSdkRequest,
} from 'sdkwork-drive-pc-admin-core';
import { SdkworkBackendClient as ModelsBackendClient } from '@sdkwork/models-backend-sdk';
import { SdkworkAppClient as ModelsAppClient } from '@sdkwork/models-app-sdk';
import { SdkworkBackendClient as MembershipBackendClient } from '@sdkwork/membership-backend-sdk';
import { SdkworkBackendClient as CommunityBackendClient } from '@sdkwork/community-backend-sdk';
import { SdkworkBackendClient as CourseBackendClient } from '@sdkwork/course-backend-sdk';
import { SdkworkBackendClient as PaymentBackendClient } from '@sdkwork/payment-backend-sdk';
import { SdkworkBackendClient as BaseDataBackendClient } from '@sdkwork/base-data-backend-sdk';
import { SdkworkBackendClient as PromotionBackendClient } from '@sdkwork/promotion-backend-sdk';
import { SdkworkBackendClient as PartnerBackendClient } from '@sdkwork/partner-backend-sdk';
import { SdkworkBackendClient as MessagingBackendClient } from '@sdkwork/messaging-backend-sdk';
import { SdkworkBackendClient as AiotBackendClient } from '@sdkwork/aiot-backend-sdk';
import { SdkworkAppClient as AiotAppClient } from '@sdkwork/aiot-app-sdk';
import { SdkworkBackendClient as ShopBackendClient } from '@sdkwork/shop-backend-sdk';
import { SdkworkBackendClient as CompanyBackendClient } from '@sdkwork/company-backend-sdk';
import { SdkworkBackendClient as InventoryBackendClient } from '@sdkwork/inventory-backend-sdk';
import { SdkworkOrderBackendClient } from '@sdkwork/order-backend-sdk';
import { SdkworkAiClient, type SdkworkAiConfig } from '@sdkwork/cloudrouter-open-sdk';
import {
  createClient as createSdkworkDriveOpenClient,
  type SdkworkCustomClient as SdkworkDriveOpenClient,
  type SdkworkConfig as SdkworkDriveOpenConfig,
} from '@sdkwork/drive-sdk';
import {
  createClient as createSdkworkFeedsOpenClient,
  type SdkworkFeedsOpenClient,
  type SdkworkCustomConfig as SdkworkFeedsOpenConfig,
} from '@sdkwork/feeds-sdk';
import {
  SdkworkAppClient as SdkworkGenerationsAppClient,
  type SdkworkAppConfig as SdkworkGenerationsAppConfig,
} from '@sdkwork/generations-app-sdk';
import {
  SdkworkAppClient as SdkworkMemoryAppClient,
  type SdkworkAppConfig as SdkworkMemoryAppConfig,
} from '@sdkwork/memory-app-sdk';
import {
  createClient as createCommunityAppSdkClient,
  type SdkworkAppConfig as SdkworkCommunityAppConfig,
  type SdkworkCommunityAppClient,
} from '@sdkwork/community-app-sdk';
import {
  createClient as createPromptsAppSdkClient,
  type SdkworkAppConfig as SdkworkPromptsAppConfig,
  type SdkworkAppClient as PromptsAppClient,
} from '@sdkwork/prompts-app-sdk';
import {
  createClient as createSkillsAppSdkClient,
  type SdkworkAppConfig as SdkworkSkillsAppConfig,
  type SdkworkSkillsAppClient as SkillsAppClient,
} from '@sdkwork/skills-app-sdk';
import { SdkworkBackendClient as SkillsBackendClient } from '@sdkwork/skills-backend-sdk';
import { SdkworkBackendClient as McpBackendClient } from '@sdkwork/mcp-backend-sdk';
import { SdkworkBackendClient as MemoryBackendClient } from '@sdkwork/memory-backend-sdk';
import { SdkworkBackendClient as PluginsBackendClient } from '@sdkwork/plugins-backend-sdk';
import {
  createPluginsAppClient,
  type SdkworkPluginsAppClient,
  type SdkworkAppConfig as SdkworkPluginsAppConfig,
} from '@sdkwork/plugins-app-sdk';
import {
  createClient as createMcpAppSdkClient,
  type SdkworkAppConfig as SdkworkMcpAppConfig,
  type SdkworkMcpAppClient as McpAppClient,
} from '@sdkwork/mcp-app-sdk';
import {
  SdkworkAppClient as SdkworkAgentAppClient,
  type SdkworkAppConfig as SdkworkAgentAppConfig,
} from '@sdkwork/agents-app-sdk';
import {
  SdkworkAppClient as SdkworkAssetsAppClient,
  type SdkworkAppConfig as SdkworkAssetsAppConfig,
} from '@sdkwork/assets-app-sdk';
import {
  SdkworkBackendClient as SdkworkAgentBackendClient,
  type SdkworkBackendConfig as SdkworkAgentBackendConfig,
} from '@sdkwork/agents-backend-sdk';
import {
  SdkworkPromptsBackendClient,
  createClient as createPromptsBackendSdkClient,
  type SdkworkBackendConfig as SdkworkPromptsBackendConfig,
} from '@sdkwork/prompts-backend-sdk';
import {
  SdkworkDeployAppClient,
  type SdkworkAppConfig as SdkworkDeployAppConfig,
} from '@sdkwork/deployments-app-sdk';
import { SdkworkDeployBackendClient as DeployBackendClient } from '@sdkwork/deployments-backend-sdk';
import {
  SdkworkAppstoreAppClient,
  type SdkworkAppConfig as SdkworkAppstoreAppConfig,
} from '@sdkwork/appstore-app-sdk';
import { SdkworkAppstoreBackendClient as AppstoreBackendClient } from '@sdkwork/appstore-backend-sdk';
import {
  SdkworkAppClient as SdkworkAppbaseAppClient,
  type SdkworkAppConfig as SdkworkAppbaseAppConfig,
} from '@sdkwork/iam-app-sdk';
import {
  SdkworkBackendClient as SdkworkAppbaseBackendClient,
  type SdkworkBackendConfig as SdkworkAppbaseBackendConfig,
} from '@sdkwork/iam-backend-sdk';
import {
  SdkworkAppClient as MessagingAppClient,
  type SdkworkAppConfig as MessagingAppConfig,
} from '@sdkwork/messaging-app-sdk';
import {
  createDriveAppClient,
  type SdkworkAppConfig as SdkworkDriveAppConfig,
  type SdkworkDriveAppClient,
} from '@sdkwork/drive-app-sdk';
import {
  SdkworkAppClient as AccountAppClient,
  type SdkworkAppConfig as AccountAppConfig,
} from '@sdkwork/account-app-sdk';
import {
  SdkworkAppClient as CatalogAppClient,
  type SdkworkAppConfig as CatalogAppConfig,
} from '@sdkwork/catalog-app-sdk';
import {
  SdkworkAppClient as MembershipAppClient,
  type SdkworkAppConfig as MembershipAppConfig,
} from '@sdkwork/membership-app-sdk';
import {
  SdkworkAppClient as OrderAppClient,
  type SdkworkAppConfig as OrderAppConfig,
} from '@sdkwork/order-app-sdk';
import {
  SdkworkAppClient as PaymentAppClient,
  type SdkworkAppConfig as PaymentAppConfig,
} from '@sdkwork/payment-app-sdk';
import {
  SdkworkAppClient as PromotionAppClient,
  type SdkworkAppConfig as PromotionAppConfig,
} from '@sdkwork/promotion-app-sdk';
import {
  SdkworkAppClient as PartnerAppClient,
  type SdkworkAppConfig as PartnerAppConfig,
} from '@sdkwork/partner-app-sdk';
import {
  createSandboxAppClient,
  type SandboxAppClient,
} from './sandbox-instances-client.ts';
import {
  clearStoredAppSessionToken,
  isStoredAppSessionIdentityCurrent,
  loadStoredAppSessionToken,
  readStoredAppSessionIdentity,
  subscribeStoredAppSessionChange,
} from './app-session-token.ts';
import { resetCloudRouterIamRuntime } from './iam-runtime.ts';
import { buildPortalAuthLoginRedirect, isProtectedPortalPath } from './portal-auth.ts';
import { normalizeGeneratedSdkBaseUrl } from './sdk-base-url.ts';
import {
  attachSdkworkSdkLocaleBoundary,
  type SdkworkSdkLocaleBoundaryClient,
} from './sdk-locale.ts';

export { normalizeGeneratedSdkBaseUrl } from './sdk-base-url.ts';
import {
  registerCloudRouterEntrySdkResetListener,
  resetCloudRouterSdkClients as resetCloudRouterEntrySdkClients,
} from './entry-sdk-clients.ts';
import {
  attachSdkworkSdkSessionAuthBoundary,
  type SdkworkSdkClientWithHttp,
} from '@sdkwork/auth-runtime-pc-react/attachSdkworkSdkSessionAuthBoundary';
import {
  handleSdkworkSessionAuthUnauthorizedError,
  resetSdkworkSessionAuthRedirectState,
} from '@sdkwork/auth-runtime-pc-react/handleSdkworkSessionAuthUnauthorizedError';
import { isSdkworkSdkSessionAuthError } from '@sdkwork/auth-runtime-pc-react/sdkSessionAuthError';
import { readCloudRouterRuntimeEnv } from './utils/env.ts';
import {
  resolveCanonicalDependencySurfaceBaseUrl,
  resolveSharedDependencySurfaceBaseUrl,
} from './sdk-base-url.ts';
import {
  prepareCredentialEntryTokens,
  readBootstrapAccessTokenFromProcessEnv,
  SDKWORK_ACCESS_TOKEN_ENV_KEY,
} from '@sdkwork/iam-credential-entry';

export const APP_API_PREFIX = '/app/v3/api';
export const BACKEND_API_PREFIX = '/backend/v3/api';
export { SDKWORK_ACCESS_TOKEN_ENV_KEY };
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

  // Identity projection headers are rejected on every surface (40001), so
  // they are stripped regardless of the route. Query/body current-tenant
  // selectors are only stripped on app/open surfaces; backend admin filters
  // may legitimately filter by tenant id in query parameters.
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

export interface SdkworkGenerationsAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkMemoryAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkCommunityAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkPromptsAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkSkillsAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkPluginsAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkMcpAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkAgentAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkAssetsAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkAgentBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkPromptsBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkDriveAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface SdkworkAppbaseBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

/**
 * Shop (merchandise catalog) backend client options.
 *
 * The catalog management surface — products, SKUs, categories, category
 * attributes, attribute values, brands, price lists, media — is owned by the
 * storefront module and served under the shared backend API prefix.
 */
export interface SdkworkShopBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

/** Company (企业中心) backend client options: enterprise and recruitment admin. */
export interface SdkworkCompanyBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

/** Inventory backend client options (stock levels, movements, reservations). */
export interface SdkworkInventoryBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

/** Order backend client options (shipments and shipment packages). */
export interface SdkworkOrderBackendSdkClientOptions {
  backendBaseUrl?: string;
  platform?: string;
  tokenManager?: AuthTokenManager;
  timeout?: number;
}

export interface CloudRouterAiSdkClientOptions {
  aiBaseUrl?: string;
  apiKey?: string;
  platform?: string;
  timeout?: number;
}

export interface CloudRouterDriveOpenSdkClientOptions {
  driveOpenBaseUrl?: string;
  timeout?: number;
}

export type CloudRouterAppSdkClient = SdkworkAppClient;
export type CloudRouterBackendSdkClient = SdkworkBackendClient;
export type SdkworkAppbaseAppSdkClient = SdkworkAppbaseAppClient;
export type SdkworkAppbaseBackendSdkClient = SdkworkAppbaseBackendClient;
export type SdkworkMessagingAppSdkClient = MessagingAppClient;
export type SdkworkGenerationsAppSdkClient = SdkworkGenerationsAppClient;
export type SdkworkMemoryAppSdkClient = SdkworkMemoryAppClient;
export type SdkworkCommunityAppSdkClient = SdkworkCommunityAppClient;
export type SdkworkPromptsAppSdkClient = PromptsAppClient;
export type SdkworkSkillsAppSdkClient = SkillsAppClient;
export type SdkworkPluginsAppSdkClient = SdkworkPluginsAppClient;
export type SdkworkMcpAppSdkClient = McpAppClient;
export type SdkworkAgentAppSdkClient = SdkworkAgentAppClient;
export type SdkworkAssetsAppSdkClient = SdkworkAssetsAppClient;
export type SdkworkAgentBackendSdkClient = SdkworkAgentBackendClient;
export type SdkworkPromptsBackendSdkClient = SdkworkPromptsBackendClient;
export type SdkworkDriveAppSdkClient = SdkworkDriveAppClient;
export type SdkworkMembershipBackendSdkClient = MembershipBackendClient;
export type SdkworkPaymentBackendSdkClient = PaymentBackendClient;
export type SdkworkShopBackendSdkClient = ShopBackendClient;
export type SdkworkCompanyBackendSdkClient = CompanyBackendClient;
export type SdkworkInventoryBackendSdkClient = InventoryBackendClient;
export type SdkworkOrderBackendSdkClient = SdkworkOrderBackendClient;
export type SdkworkAppstoreBackendSdkClient = AppstoreBackendClient;
export type SdkworkDeploymentsBackendSdkClient = DeployBackendClient;
export type SdkworkBaseDataBackendSdkClient = BaseDataBackendClient;
export type SdkworkPromotionBackendSdkClient = PromotionBackendClient;
/**
 * Buyer-facing catalog contracts.
 *
 * Re-exported so a storefront package resolves the Product Center read model
 * (products, SKUs, categories, attributes) through this commons port instead of
 * declaring a second dependency on the generated SDK. The generated catalog app
 * SDK remains the authority; these aliases only name its wire types.
 */
export type {
  CatalogAttribute,
  CatalogAttributePageData,
  CatalogCategory,
  CatalogCategoryPageData,
  CatalogProduct,
  CatalogProductPageData,
  CatalogSku,
  CatalogSkuPageData,
  PageInfo as CatalogPageInfo,
} from '@sdkwork/catalog-app-sdk';
export type {
  CouponStock as SdkworkPromotionCouponStock,
  CouponStockRequest as SdkworkPromotionCouponStockRequest,
  PromotionCampaign as SdkworkPromotionCampaign,
  PromotionCampaignRequest as SdkworkPromotionCampaignRequest,
  PromotionCodeBatch as SdkworkPromotionCodeBatch,
  PromotionCodeBatchRequest as SdkworkPromotionCodeBatchRequest,
  PromotionCouponBenefitRequest as SdkworkPromotionCouponBenefitRequest,
  PromotionDistributionRequest as SdkworkPromotionDistributionRequest,
  PromotionDistributionTask as SdkworkPromotionDistributionTask,
  PromotionOffer as SdkworkPromotionOffer,
  PromotionOfferRequest as SdkworkPromotionOfferRequest,
} from '@sdkwork/promotion-backend-sdk';
export type SdkworkAccountAppSdkClient = AccountAppClient;
export type SdkworkCatalogAppSdkClient = CatalogAppClient;
export type SdkworkMembershipAppSdkClient = MembershipAppClient;
export type SdkworkOrderAppSdkClient = OrderAppClient;
export type SdkworkPaymentAppSdkClient = PaymentAppClient;
export type SdkworkPromotionAppSdkClient = PromotionAppClient;
export type SdkworkAccountAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkCatalogAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkMembershipAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkOrderAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkPaymentAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkPromotionAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkMessagingAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkMembershipBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;
export type SdkworkPaymentBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;
export type SdkworkBaseDataBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;
export type SdkworkPromotionBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;
export type SdkworkPartnerBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;
export type SdkworkPartnerAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type CloudRouterAiSdkClient = SdkworkAiClient;
export type CloudRouterDriveOpenSdkClient = SdkworkDriveOpenClient;
export type CloudRouterFeedsOpenSdkClient = SdkworkFeedsOpenClient;
export type CloudRouterFeedsOpenSdkClientOptions = {
  feedsBaseUrl?: string;
  platform?: string;
  timeout?: number;
};

type CloudRouterSdkRuntimeHost = typeof globalThis & {
  __SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__?: CloudRouterAppSdkClient | null;
  __SDKWORK_CLOUDROUTER_ROUTER_BACKEND_SDK_CLIENT__?: CloudRouterBackendSdkClient | null;
  __SDKWORK_APPBASE_APP_SDK_CLIENT__?: SdkworkAppbaseAppSdkClient | null;
  __SDKWORK_APPBASE_BACKEND_SDK_CLIENT__?: SdkworkAppbaseBackendSdkClient | null;
  __SDKWORK_APPSTORE_BACKEND_SDK_CLIENT__?: SdkworkAppstoreBackendSdkClient | null;
  __SDKWORK_DEPLOYMENTS_BACKEND_SDK_CLIENT__?: SdkworkDeploymentsBackendSdkClient | null;
  __SDKWORK_MESSAGING_APP_SDK_CLIENT__?: SdkworkMessagingAppSdkClient | null;
  __SDKWORK_GENERATIONS_APP_SDK_CLIENT__?: SdkworkGenerationsAppSdkClient | null;
  __SDKWORK_MEMORY_APP_SDK_CLIENT__?: SdkworkMemoryAppSdkClient | null;
  __SDKWORK_COMMUNITY_APP_SDK_CLIENT__?: SdkworkCommunityAppSdkClient | null;
  __SDKWORK_AGENT_APP_SDK_CLIENT__?: SdkworkAgentAppSdkClient | null;
  __SDKWORK_ASSETS_APP_SDK_CLIENT__?: SdkworkAssetsAppSdkClient | null;
  __SDKWORK_AGENT_BACKEND_SDK_CLIENT__?: SdkworkAgentBackendSdkClient | null;
  __SDKWORK_DRIVE_APP_SDK_CLIENT__?: SdkworkDriveAppSdkClient | null;
  __SDKWORK_ACCOUNT_APP_SDK_CLIENT__?: SdkworkAccountAppSdkClient | null;
  __SDKWORK_PARTNER_APP_SDK_CLIENT__?: PartnerAppClient | null;
  __SDKWORK_CATALOG_APP_SDK_CLIENT__?: SdkworkCatalogAppSdkClient | null;
  __SDKWORK_MEMBERSHIP_APP_SDK_CLIENT__?: SdkworkMembershipAppSdkClient | null;
  __SDKWORK_ORDER_APP_SDK_CLIENT__?: SdkworkOrderAppSdkClient | null;
  __SDKWORK_PAYMENT_APP_SDK_CLIENT__?: SdkworkPaymentAppSdkClient | null;
  __SDKWORK_PROMOTION_APP_SDK_CLIENT__?: SdkworkPromotionAppSdkClient | null;
  __SDKWORK_CLOUDROUTER_ROUTER_AI_SDK_CLIENT__?: CloudRouterAiSdkClient | null;
  __SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__?: CloudRouterDriveOpenSdkClient | null;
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
let backendClient: CloudRouterBackendSdkClient | null = null;
let appbaseAppClient: SdkworkAppbaseAppClient | null = null;
let appbaseBackendClient: SdkworkAppbaseBackendClient | null = null;
let messagingAppClient: MessagingAppClient | null = null;
let appstoreBackendClient: AppstoreBackendClient | null = null;
let deploymentsBackendClient: DeployBackendClient | null = null;
let generationsAppClient: SdkworkGenerationsAppClient | null = null;
let memoryAppClient: SdkworkMemoryAppClient | null = null;
let communityAppClient: SdkworkCommunityAppClient | null = null;
let deploymentsAppClient: SdkworkDeployAppClient | null = null;
let appstoreAppClient: SdkworkAppstoreAppClient | null = null;
let promptsAppClient: PromptsAppClient | null = null;
let skillsAppClient: SkillsAppClient | null = null;
let pluginsAppClient: SdkworkPluginsAppClient | null = null;
let mcpAppClient: McpAppClient | null = null;
let agentAppClient: SdkworkAgentAppClient | null = null;
let assetsAppClient: SdkworkAssetsAppClient | null = null;
let agentBackendClient: SdkworkAgentBackendClient | null = null;
let promptsBackendClient: SdkworkPromptsBackendClient | null = null;
let driveAppClient: SdkworkDriveAppClient | null = null;
let membershipBackendClient: MembershipBackendClient | null = null;
let communityBackendClient: CommunityBackendClient | null = null;
let courseBackendClient: CourseBackendClient | null = null;
let paymentBackendClient: PaymentBackendClient | null = null;
let baseDataBackendClient: BaseDataBackendClient | null = null;
let promotionBackendClient: PromotionBackendClient | null = null;
let partnerBackendClient: PartnerBackendClient | null = null;
let messagingBackendClient: MessagingBackendClient | null = null;
let aiotBackendClient: AiotBackendClient | null = null;
let aiotAppClient: AiotAppClient | null = null;
let sandboxAppClient: SandboxAppClient | null = null;
let shopBackendClient: ShopBackendClient | null = null;
let companyBackendClient: CompanyBackendClient | null = null;
let inventoryBackendClient: InventoryBackendClient | null = null;
let orderBackendClient: SdkworkOrderBackendClient | null = null;
let partnerAppClient: PartnerAppClient | null = null;
let accountAppClient: AccountAppClient | null = null;
let catalogAppClient: CatalogAppClient | null = null;
let membershipAppClient: MembershipAppClient | null = null;
let orderAppClient: OrderAppClient | null = null;
let paymentAppClient: PaymentAppClient | null = null;
let promotionAppClient: PromotionAppClient | null = null;
let aiClient: SdkworkAiClient | null = null;
let aiClientSessionKey: string | undefined;
let driveOpenClient: SdkworkDriveOpenClient | null = null;
let feedsOpenClient: SdkworkFeedsOpenClient | null = null;
let cloudRouterGlobalTokenManager: AuthTokenManager | null = null;
let cloudRouterSessionAuthRedirectTarget: string | null = null;


export function createCloudRouterAppSdkClient(options: CloudRouterAppSdkClientOptions = {}): CloudRouterAppSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAppClient(buildAppConfig(options)), {
    redirectOnUnauthorized: true,
  });
}

export function createCloudRouterBackendSdkClient(options: CloudRouterBackendSdkClientOptions = {}): CloudRouterBackendSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkBackendClient(buildBackendConfig(options)), {
    redirectOnUnauthorized: true,
  });
}

export function createSdkworkAppbaseAppSdkClient(
  options: SdkworkAppbaseAppSdkClientOptions = {},
): SdkworkAppbaseAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAppbaseAppClient(buildAppbaseAppConfig(options)));
}

export function createSdkworkAppbaseBackendSdkClient(
  options: SdkworkAppbaseBackendSdkClientOptions = {},
): SdkworkAppbaseBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAppbaseBackendClient(buildAppbaseBackendConfig(options)));
}

export function createSdkworkMessagingAppSdkClient(
  options: SdkworkMessagingAppSdkClientOptions = {},
): MessagingAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new MessagingAppClient(buildMessagingAppConfig(options)));
}

export function createSdkworkGenerationsAppSdkClient(
  options: SdkworkGenerationsAppSdkClientOptions = {},
): SdkworkGenerationsAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkGenerationsAppClient(buildGenerationsAppConfig(options)));
}

export function createSdkworkMemoryAppSdkClient(
  options: SdkworkMemoryAppSdkClientOptions = {},
): SdkworkMemoryAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkMemoryAppClient(buildMemoryAppConfig(options)));
}

export function createSdkworkCommunityAppSdkClient(
  options: SdkworkCommunityAppSdkClientOptions = {},
): SdkworkCommunityAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(createCommunityAppSdkClient(buildCommunityAppConfig(options)));
}

export function createSdkworkPromptsAppSdkClient(
  options: SdkworkPromptsAppSdkClientOptions = {},
): PromptsAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(createPromptsAppSdkClient(buildPromptsAppConfig(options)));
}

export function createSdkworkSkillsAppSdkClient(
  options: SdkworkSkillsAppSdkClientOptions = {},
): SkillsAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(createSkillsAppSdkClient(buildSkillsAppConfig(options)));
}

export function createSdkworkPluginsAppSdkClient(
  options: SdkworkPluginsAppSdkClientOptions = {},
): SdkworkPluginsAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    createPluginsAppClient(buildPluginsAppConfig(options)),
  );
}

export function createSdkworkMcpAppSdkClient(
  options: SdkworkMcpAppSdkClientOptions = {},
): McpAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(createMcpAppSdkClient(buildMcpAppConfig(options)));
}

export function createSdkworkAgentAppSdkClient(
  options: SdkworkAgentAppSdkClientOptions = {},
): SdkworkAgentAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAgentAppClient(buildAgentAppConfig(options)));
}

export function createSdkworkAssetsAppSdkClient(
  options: SdkworkAssetsAppSdkClientOptions = {},
): SdkworkAssetsAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAssetsAppClient(buildAssetsAppConfig(options)));
}

export type SdkworkDeploymentsAppSdkClientOptions = CloudRouterAppSdkClientOptions;

export function createSdkworkDeploymentsAppSdkClient(
  options: SdkworkDeploymentsAppSdkClientOptions = {},
): SdkworkDeployAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkDeployAppClient(buildDeploymentsAppConfig(options)));
}

export function getSdkworkDeploymentsAppSdkClient(
  options: SdkworkDeploymentsAppSdkClientOptions = {},
): SdkworkDeployAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkDeploymentsAppSdkClient(options);
  }
  if (!deploymentsAppClient) {
    deploymentsAppClient = createSdkworkDeploymentsAppSdkClient();
  }
  return deploymentsAppClient;
}

export type SdkworkAppstoreAppSdkClientOptions = CloudRouterAppSdkClientOptions;
export type SdkworkAppstoreBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export function createSdkworkAppstoreAppSdkClient(
  options: SdkworkAppstoreAppSdkClientOptions = {},
): SdkworkAppstoreAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAppstoreAppClient(buildAppstoreAppConfig(options)));
}

export function getSdkworkAppstoreAppSdkClient(
  options: SdkworkAppstoreAppSdkClientOptions = {},
): SdkworkAppstoreAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAppstoreAppSdkClient(options);
  }
  if (!appstoreAppClient) {
    appstoreAppClient = createSdkworkAppstoreAppSdkClient();
  }
  return appstoreAppClient;
}

export function createSdkworkAppstoreBackendSdkClient(
  options: SdkworkAppstoreBackendSdkClientOptions = {},
): AppstoreBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new AppstoreBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_APPSTORE_BACKEND_API_BASE_URL')),
  );
}

export function getSdkworkAppstoreBackendSdkClient(
  options: SdkworkAppstoreBackendSdkClientOptions = {},
): AppstoreBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAppstoreBackendSdkClient(options);
  }
  if (!appstoreBackendClient) {
    appstoreBackendClient = createSdkworkAppstoreBackendSdkClient();
  }
  return appstoreBackendClient;
}

export type SdkworkDeploymentsBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export function createSdkworkDeploymentsBackendSdkClient(
  options: SdkworkDeploymentsBackendSdkClientOptions = {},
): DeployBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new DeployBackendClient(
      buildDependencyBackendConfig(options, 'VITE_SDKWORK_DEPLOYMENTS_BACKEND_API_BASE_URL'),
    ),
  );
}

export function getSdkworkDeploymentsBackendSdkClient(
  options: SdkworkDeploymentsBackendSdkClientOptions = {},
): DeployBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkDeploymentsBackendSdkClient(options);
  }
  if (!deploymentsBackendClient) {
    deploymentsBackendClient = createSdkworkDeploymentsBackendSdkClient();
  }
  return deploymentsBackendClient;
}

export function createSdkworkAgentBackendSdkClient(
  options: SdkworkAgentBackendSdkClientOptions = {},
): SdkworkAgentBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(new SdkworkAgentBackendClient(buildAgentBackendConfig(options)));
}

export function createSdkworkPromptsBackendSdkClient(
  options: SdkworkPromptsBackendSdkClientOptions = {},
): SdkworkPromptsBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(createPromptsBackendSdkClient(buildPromptsBackendConfig(options)));
}

export function createSdkworkMembershipBackendSdkClient(
  options: SdkworkMembershipBackendSdkClientOptions = {},
): MembershipBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new MembershipBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_MEMBERSHIP_BACKEND_API_BASE_URL')),
  );
}

export type SdkworkCommunityBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export function createSdkworkCommunityBackendSdkClient(
  options: SdkworkCommunityBackendSdkClientOptions = {},
): CommunityBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new CommunityBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_COMMUNITY_BACKEND_API_BASE_URL')),
  );
}

/**
 * Shop (merchandise catalog) backend client.
 *
 * The Product Center reads and writes the catalog through this port so the
 * admin surface can never drift from the storefront's own product, SKU,
 * category, attribute, and brand contract.
 */
export function createSdkworkShopBackendSdkClient(
  options: SdkworkShopBackendSdkClientOptions = {},
): ShopBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new ShopBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_SHOP_BACKEND_API_BASE_URL')),
  );
}

export function getSdkworkShopBackendSdkClient(
  options: SdkworkShopBackendSdkClientOptions = {},
): ShopBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkShopBackendSdkClient(options);
  }
  if (!shopBackendClient) {
    shopBackendClient = createSdkworkShopBackendSdkClient();
  }
  return shopBackendClient;
}

/**
 * Company (enterprise center) backend client.
 *
 * The enterprise center's company management, classification dictionary,
 * industry dictionary, recruitment moderation, and application funnel read and
 * write through this port, so the admin surface can never drift from the
 * company module's own contract.
 */
export function createSdkworkCompanyBackendSdkClient(
  options: SdkworkCompanyBackendSdkClientOptions = {},
): CompanyBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new CompanyBackendClient(
      buildDependencyBackendConfig(options, 'VITE_SDKWORK_COMPANY_BACKEND_API_BASE_URL'),
    ),
  );
}

export function getSdkworkCompanyBackendSdkClient(
  options: SdkworkCompanyBackendSdkClientOptions = {},
): CompanyBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkCompanyBackendSdkClient(options);
  }
  if (!companyBackendClient) {
    companyBackendClient = createSdkworkCompanyBackendSdkClient();
  }
  return companyBackendClient;
}

/** Inventory backend client: stock levels, movements, and reservations. */
export function createSdkworkInventoryBackendSdkClient(
  options: SdkworkInventoryBackendSdkClientOptions = {},
): InventoryBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new InventoryBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_INVENTORY_BACKEND_API_BASE_URL')),
  );
}

export function getSdkworkInventoryBackendSdkClient(
  options: SdkworkInventoryBackendSdkClientOptions = {},
): InventoryBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkInventoryBackendSdkClient(options);
  }
  if (!inventoryBackendClient) {
    inventoryBackendClient = createSdkworkInventoryBackendSdkClient();
  }
  return inventoryBackendClient;
}

/** Order backend client: shipment and shipment-package management. */
export function createSdkworkOrderBackendSdkClient(
  options: SdkworkOrderBackendSdkClientOptions = {},
): SdkworkOrderBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new SdkworkOrderBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_ORDER_BACKEND_API_BASE_URL')),
  );
}

export function getSdkworkOrderBackendSdkClient(
  options: SdkworkOrderBackendSdkClientOptions = {},
): SdkworkOrderBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkOrderBackendSdkClient(options);
  }
  if (!orderBackendClient) {
    orderBackendClient = createSdkworkOrderBackendSdkClient();
  }
  return orderBackendClient;
}

export type SdkworkCourseBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export function createSdkworkCourseBackendSdkClient(
  options: SdkworkCourseBackendSdkClientOptions = {},
): CourseBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new CourseBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_COURSE_BACKEND_API_BASE_URL')),
  );
}

export function createSdkworkPaymentBackendSdkClient(
  options: SdkworkPaymentBackendSdkClientOptions = {},
): PaymentBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new PaymentBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_PAYMENT_BACKEND_API_BASE_URL')),
  );
}

export function createSdkworkPromotionBackendSdkClient(
  options: SdkworkPromotionBackendSdkClientOptions = {},
): PromotionBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new PromotionBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_PROMOTION_BACKEND_API_BASE_URL')),
  );
}

export function createSdkworkPartnerBackendSdkClient(
  options: SdkworkPartnerBackendSdkClientOptions = {},
): PartnerBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new PartnerBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_PARTNER_BACKEND_API_BASE_URL')),
  );
}

export type SdkworkMessagingBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export function createSdkworkMessagingBackendSdkClient(
  options: SdkworkMessagingBackendSdkClientOptions = {},
): MessagingBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new MessagingBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_MESSAGING_BACKEND_API_BASE_URL')),
  );
}

export type SdkworkAiotBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

/**
 * AIoT backend client used by the Smart Hardware Center (`/admin/hardware`).
 *
 * The AIoT management API is owned by the SDKWork AIoT application and served
 * under the same backend API surface (`/backend/v3/api/iot/...`), so this
 * factory follows the dependency-backend chain: explicit override, the
 * `VITE_SDKWORK_AIOT_BACKEND_API_BASE_URL` family key, the portal backend key,
 * the shared public SDK root and finally the same-origin `/backend/v3/api`
 * prefix. Session auth, locale propagation and projection sanitization are
 * attached by the shared Cloud Router SDK boundary, exactly as for every other
 * dependency backend family.
 */
export function createSdkworkAiotBackendSdkClient(
  options: SdkworkAiotBackendSdkClientOptions = {},
): AiotBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new AiotBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_AIOT_BACKEND_API_BASE_URL')),
  );
}

export function getSdkworkAiotBackendSdkClient(
  options: SdkworkAiotBackendSdkClientOptions = {},
): AiotBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAiotBackendSdkClient(options);
  }
  if (!aiotBackendClient) {
    aiotBackendClient = createSdkworkAiotBackendSdkClient();
  }
  return aiotBackendClient;
}

export type SdkworkAiotAppSdkClientOptions = CloudRouterAppSdkClientOptions;

/**
 * AIoT app (user-surface) client used by the console Smart Hardware group.
 *
 * The user-facing AIoT operations — own device list/detail, device twin, device
 * events, and device commands — live on the app API surface
 * (`/app/v3/api/iot/...`). The client follows the dependency-app base-url chain
 * (explicit override, `VITE_SDKWORK_AIOT_APP_API_BASE_URL`, portal app key, the
 * shared public SDK root, then the same-origin `/app/v3/api` prefix) and carries
 * the portal session auth, locale, and projection boundaries.
 */
export function createSdkworkAiotAppSdkClient(
  options: SdkworkAiotAppSdkClientOptions = {},
): AiotAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new AiotAppClient(buildDependencyAppConfig(options, 'VITE_SDKWORK_AIOT_APP_API_BASE_URL')),
  );
}

export function getSdkworkAiotAppSdkClient(
  options: SdkworkAiotAppSdkClientOptions = {},
): AiotAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAiotAppSdkClient(options);
  }
  if (!aiotAppClient) {
    aiotAppClient = createSdkworkAiotAppSdkClient();
  }
  return aiotAppClient;
}

export type CloudRouterSandboxAppClientOptions = CloudRouterAppSdkClientOptions;

/**
 * VM instance client used by the console's Virtual Machines group.
 *
 * `sandbox_instance` is the per-user VM registry owned by sdkwork-sandbox and
 * served on that module's app-api face (`/app/v3/api/sandbox/...`). The client
 * follows the dependency-app base-url chain (explicit override,
 * `VITE_SDKWORK_SANDBOX_APP_API_BASE_URL`, portal app key, the shared public SDK
 * root, then the same-origin `/app/v3/api` prefix) and carries the portal
 * session auth, locale, and projection boundaries, so a revoked session signs
 * the operator out instead of painting a wall of failed reads.
 *
 * The transport itself lives in `./sandbox-instances-client.ts` because
 * sdkwork-sandbox has no active generated SDK family (see that module's header).
 */
export function createCloudRouterSandboxAppClient(
  options: CloudRouterSandboxAppClientOptions = {},
): SandboxAppClient {
  const baseUrl = normalizeGeneratedSdkBaseUrl(
    resolveDependencyAppSurfaceBaseUrl(options, 'VITE_SDKWORK_SANDBOX_APP_API_BASE_URL'),
    APP_API_PREFIX,
  );
  const client = createSandboxAppClient(
    baseUrl,
    resolveCloudRouterSdkTokenManager(options.tokenManager),
    options.timeout,
  );
  return attachCloudRouterSdkSessionAuthBoundary(client);
}

export function getCloudRouterSandboxAppClient(
  options: CloudRouterSandboxAppClientOptions = {},
): SandboxAppClient {
  if (hasRuntimeOverrides(options)) {
    return createCloudRouterSandboxAppClient(options);
  }
  if (!sandboxAppClient) {
    sandboxAppClient = createCloudRouterSandboxAppClient();
  }
  return sandboxAppClient;
}

export function createSdkworkPartnerAppSdkClient(
  options: SdkworkPartnerAppSdkClientOptions = {},
): PartnerAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new PartnerAppClient(buildPartnerAppConfig(options)),
  );
}

export function createSdkworkDriveAppSdkClient(
  options: SdkworkDriveAppSdkClientOptions = {},
): SdkworkDriveAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(createDriveAppClient(buildDriveAppConfig(options)));
}

export function createSdkworkAccountAppSdkClient(
  options: SdkworkAccountAppSdkClientOptions = {},
): AccountAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new AccountAppClient(buildAccountAppConfig(options)));
}

export function createSdkworkCatalogAppSdkClient(
  options: SdkworkCatalogAppSdkClientOptions = {},
): CatalogAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new CatalogAppClient(buildCatalogAppConfig(options)));
}

export function createSdkworkMembershipAppSdkClient(
  options: SdkworkMembershipAppSdkClientOptions = {},
): MembershipAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new MembershipAppClient(buildMembershipAppConfig(options)));
}

export function createSdkworkOrderAppSdkClient(
  options: SdkworkOrderAppSdkClientOptions = {},
): OrderAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new OrderAppClient(buildOrderAppConfig(options)));
}

export function createSdkworkPaymentAppSdkClient(
  options: SdkworkPaymentAppSdkClientOptions = {},
): PaymentAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new PaymentAppClient(buildPaymentAppConfig(options)));
}

export function createSdkworkPromotionAppSdkClient(
  options: SdkworkPromotionAppSdkClientOptions = {},
): PromotionAppClient {
  return attachCloudRouterSdkSessionAuthBoundary(new PromotionAppClient(buildPromotionAppConfig(options)));
}

export function createCloudRouterAiSdkClient(options: CloudRouterAiSdkClientOptions = {}): SdkworkAiClient {
  return new SdkworkAiClient(buildAiConfig(options));
}

export function createSdkworkDriveOpenSdkClient(
  options: CloudRouterDriveOpenSdkClientOptions = {},
): SdkworkDriveOpenClient {
  return createSdkworkDriveOpenClient(buildDriveOpenConfig(options));
}

export function createSdkworkFeedsOpenSdkClient(
  options: CloudRouterFeedsOpenSdkClientOptions = {},
): SdkworkFeedsOpenClient {
  return createSdkworkFeedsOpenClient(buildFeedsOpenConfig(options));
}

export function getSdkworkFeedsOpenSdkClient(
  options: CloudRouterFeedsOpenSdkClientOptions = {},
): SdkworkFeedsOpenClient {
  if (options.feedsBaseUrl || options.platform || options.timeout !== undefined) {
    return createSdkworkFeedsOpenSdkClient(options);
  }
  if (!feedsOpenClient) {
    feedsOpenClient = createSdkworkFeedsOpenSdkClient();
  }
  return feedsOpenClient;
}


export type { SdkworkAppClient };
export type {
  AppApiKeyListResponse,
  CreateApiKeyRequest,
  UpdateApiKeyRequest,
} from '@sdkwork/cloudrouter-app-sdk';

export function getCloudRouterAppSdkClient(options: CloudRouterAppSdkClientOptions = {}): CloudRouterAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createCloudRouterAppSdkClient(options);
  }
  const injected = readInjectedAppSdkClient();
  if (injected) {
    // The portal's own injected app client carries the platform session, so
    // an invalid-session rejection must still clear it and redirect; only
    // dependency clients keep the non-redirecting boundary.
    return attachCloudRouterSdkSessionAuthBoundary(injected, { redirectOnUnauthorized: true });
  }
  if (!appClient) {
    appClient = createCloudRouterAppSdkClient();
  }
  return appClient;
}

export function getCloudRouterBackendSdkClient(options: CloudRouterBackendSdkClientOptions = {}): CloudRouterBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createCloudRouterBackendSdkClient(options);
  }
  const injected = readInjectedBackendSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected, { redirectOnUnauthorized: true });
  }
  if (!backendClient) {
    backendClient = createCloudRouterBackendSdkClient();
  }
  return backendClient;
}

export type ModelsBackendSdkClient = ModelsBackendClient;
export type ModelsBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

let modelsBackendClient: ModelsBackendSdkClient | null = null;

export function createModelsBackendSdkClient(
  options: ModelsBackendSdkClientOptions = {},
): ModelsBackendSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(new ModelsBackendClient(buildModelsBackendConfig(options)));
}

export function getModelsBackendSdkClient(
  options: ModelsBackendSdkClientOptions = {},
): ModelsBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createModelsBackendSdkClient(options);
  }
  if (!modelsBackendClient) {
    modelsBackendClient = createModelsBackendSdkClient();
  }
  return modelsBackendClient;
}

export type ModelsAppSdkClient = ModelsAppClient;
export type ModelsAppSdkClientOptions = CloudRouterAppSdkClientOptions;

let modelsAppClient: ModelsAppSdkClient | null = null;

export function createModelsAppSdkClient(
  options: ModelsAppSdkClientOptions = {},
): ModelsAppSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(new ModelsAppClient(buildModelsAppConfig(options)));
}

export function getModelsAppSdkClient(
  options: ModelsAppSdkClientOptions = {},
): ModelsAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createModelsAppSdkClient(options);
  }
  if (!modelsAppClient) {
    modelsAppClient = createModelsAppSdkClient();
  }
  return modelsAppClient;
}

export type SkillsBackendSdkClient = SkillsBackendClient;
export type SkillsBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

let skillsBackendClient: SkillsBackendSdkClient | null = null;

export function createSkillsBackendSdkClient(
  options: SkillsBackendSdkClientOptions = {},
): SkillsBackendSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new SkillsBackendClient(
      buildDependencyBackendConfig(options, 'VITE_SDKWORK_SKILLS_BACKEND_API_BASE_URL'),
    ),
  );
}

export function getSkillsBackendSdkClient(
  options: SkillsBackendSdkClientOptions = {},
): SkillsBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSkillsBackendSdkClient(options);
  }
  if (!skillsBackendClient) {
    skillsBackendClient = createSkillsBackendSdkClient();
  }
  return skillsBackendClient;
}

export type McpBackendSdkClient = McpBackendClient;
export type McpBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export type MemoryBackendSdkClient = MemoryBackendClient;
export type MemoryBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

export type PluginsBackendSdkClient = PluginsBackendClient;
export type PluginsBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

let mcpBackendClient: McpBackendSdkClient | null = null;
let memoryBackendClient: MemoryBackendSdkClient | null = null;
let pluginsBackendClient: PluginsBackendSdkClient | null = null;

export function createMcpBackendSdkClient(
  options: McpBackendSdkClientOptions = {},
): McpBackendSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new McpBackendClient(
      buildDependencyBackendConfig(options, 'VITE_SDKWORK_MCP_BACKEND_API_BASE_URL'),
    ),
  );
}

export function getMcpBackendSdkClient(
  options: McpBackendSdkClientOptions = {},
): McpBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createMcpBackendSdkClient(options);
  }
  if (!mcpBackendClient) {
    mcpBackendClient = createMcpBackendSdkClient();
  }
  return mcpBackendClient;
}

export function createMemoryBackendSdkClient(
  options: MemoryBackendSdkClientOptions = {},
): MemoryBackendSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new MemoryBackendClient(
      buildDependencyBackendConfig(options, 'VITE_SDKWORK_MEMORY_BACKEND_API_BASE_URL'),
    ),
  );
}

export function getMemoryBackendSdkClient(
  options: MemoryBackendSdkClientOptions = {},
): MemoryBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createMemoryBackendSdkClient(options);
  }
  if (!memoryBackendClient) {
    memoryBackendClient = createMemoryBackendSdkClient();
  }
  return memoryBackendClient;
}

export function createPluginsBackendSdkClient(
  options: PluginsBackendSdkClientOptions = {},
): PluginsBackendSdkClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new PluginsBackendClient(
      buildDependencyBackendConfig(options, 'VITE_SDKWORK_PLUGINS_BACKEND_API_BASE_URL'),
    ),
  );
}

export function getPluginsBackendSdkClient(
  options: PluginsBackendSdkClientOptions = {},
): PluginsBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createPluginsBackendSdkClient(options);
  }
  if (!pluginsBackendClient) {
    pluginsBackendClient = createPluginsBackendSdkClient();
  }
  return pluginsBackendClient;
}

export function getSdkworkAppbaseAppSdkClient(
  options: SdkworkAppbaseAppSdkClientOptions = {},
): SdkworkAppbaseAppClient {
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
  return appbaseAppClient;
}

export function getSdkworkAppbaseBackendSdkClient(
  options: SdkworkAppbaseBackendSdkClientOptions = {},
): SdkworkAppbaseBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAppbaseBackendSdkClient(options);
  }
  const injected = readInjectedAppbaseBackendSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!appbaseBackendClient) {
    appbaseBackendClient = createSdkworkAppbaseBackendSdkClient();
  }
  return appbaseBackendClient;
}

export function getSdkworkMessagingAppSdkClient(
  options: SdkworkMessagingAppSdkClientOptions = {},
): MessagingAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkMessagingAppSdkClient(options);
  }
  const injected = readInjectedMessagingAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!messagingAppClient) {
    messagingAppClient = createSdkworkMessagingAppSdkClient();
  }
  return messagingAppClient;
}

export function getSdkworkGenerationsAppSdkClient(
  options: SdkworkGenerationsAppSdkClientOptions = {},
): SdkworkGenerationsAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkGenerationsAppSdkClient(options);
  }
  const injected = readInjectedGenerationsAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!generationsAppClient) {
    generationsAppClient = createSdkworkGenerationsAppSdkClient();
  }
  return generationsAppClient;
}

export function getSdkworkMemoryAppSdkClient(
  options: SdkworkMemoryAppSdkClientOptions = {},
): SdkworkMemoryAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkMemoryAppSdkClient(options);
  }
  const injected = readInjectedMemoryAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!memoryAppClient) {
    memoryAppClient = createSdkworkMemoryAppSdkClient();
  }
  return memoryAppClient;
}

export function getSdkworkCommunityAppSdkClient(
  options: SdkworkCommunityAppSdkClientOptions = {},
): SdkworkCommunityAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkCommunityAppSdkClient(options);
  }
  const injected = readInjectedCommunityAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!communityAppClient) {
    communityAppClient = createSdkworkCommunityAppSdkClient();
  }
  return communityAppClient;
}

export function getSdkworkPromptsAppSdkClient(
  options: SdkworkPromptsAppSdkClientOptions = {},
): SdkworkPromptsAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPromptsAppSdkClient(options);
  }
  if (!promptsAppClient) {
    promptsAppClient = createSdkworkPromptsAppSdkClient();
  }
  return promptsAppClient;
}

export function getSdkworkSkillsAppSdkClient(
  options: SdkworkSkillsAppSdkClientOptions = {},
): SdkworkSkillsAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkSkillsAppSdkClient(options);
  }
  if (!skillsAppClient) {
    skillsAppClient = createSdkworkSkillsAppSdkClient();
  }
  return skillsAppClient;
}

export function getSdkworkPluginsAppSdkClient(
  options: SdkworkPluginsAppSdkClientOptions = {},
): SdkworkPluginsAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPluginsAppSdkClient(options);
  }
  if (!pluginsAppClient) {
    pluginsAppClient = createSdkworkPluginsAppSdkClient();
  }
  return pluginsAppClient;
}

export function getSdkworkMcpAppSdkClient(
  options: SdkworkMcpAppSdkClientOptions = {},
): SdkworkMcpAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkMcpAppSdkClient(options);
  }
  if (!mcpAppClient) {
    mcpAppClient = createSdkworkMcpAppSdkClient();
  }
  return mcpAppClient;
}

export function getSdkworkAgentAppSdkClient(
  options: SdkworkAgentAppSdkClientOptions = {},
): SdkworkAgentAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAgentAppSdkClient(options);
  }
  const injected = readInjectedAgentAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!agentAppClient) {
    agentAppClient = createSdkworkAgentAppSdkClient();
  }
  return agentAppClient;
}

export function getSdkworkAssetsAppSdkClient(
  options: SdkworkAssetsAppSdkClientOptions = {},
): SdkworkAssetsAppSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAssetsAppSdkClient(options);
  }
  const injected = readInjectedAssetsAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!assetsAppClient) {
    assetsAppClient = createSdkworkAssetsAppSdkClient();
  }
  return assetsAppClient;
}

export function getSdkworkAgentBackendSdkClient(
  options: SdkworkAgentBackendSdkClientOptions = {},
): SdkworkAgentBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAgentBackendSdkClient(options);
  }
  const injected = readInjectedAgentBackendSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!agentBackendClient) {
    agentBackendClient = createSdkworkAgentBackendSdkClient();
  }
  return agentBackendClient;
}

export function getSdkworkPromptsBackendSdkClient(
  options: SdkworkPromptsBackendSdkClientOptions = {},
): SdkworkPromptsBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPromptsBackendSdkClient(options);
  }
  if (!promptsBackendClient) {
    promptsBackendClient = createSdkworkPromptsBackendSdkClient();
  }
  return promptsBackendClient;
}

export function getSdkworkMembershipBackendSdkClient(
  options: SdkworkMembershipBackendSdkClientOptions = {},
): MembershipBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkMembershipBackendSdkClient(options);
  }
  if (!membershipBackendClient) {
    membershipBackendClient = createSdkworkMembershipBackendSdkClient();
  }
  return membershipBackendClient;
}

export function getSdkworkCommunityBackendSdkClient(
  options: SdkworkCommunityBackendSdkClientOptions = {},
): CommunityBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkCommunityBackendSdkClient(options);
  }
  if (!communityBackendClient) {
    communityBackendClient = createSdkworkCommunityBackendSdkClient();
  }
  return communityBackendClient;
}

export function getSdkworkCourseBackendSdkClient(
  options: SdkworkCourseBackendSdkClientOptions = {},
): CourseBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkCourseBackendSdkClient(options);
  }
  if (!courseBackendClient) {
    courseBackendClient = createSdkworkCourseBackendSdkClient();
  }
  return courseBackendClient;
}

export function getSdkworkPaymentBackendSdkClient(
  options: SdkworkPaymentBackendSdkClientOptions = {},
): PaymentBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPaymentBackendSdkClient(options);
  }
  if (!paymentBackendClient) {
    paymentBackendClient = createSdkworkPaymentBackendSdkClient();
  }
  return paymentBackendClient;
}

export function createSdkworkBaseDataBackendSdkClient(
  options: SdkworkBaseDataBackendSdkClientOptions = {},
): BaseDataBackendClient {
  return attachCloudRouterSdkSessionAuthBoundary(
    new BaseDataBackendClient(buildDependencyBackendConfig(options, 'VITE_SDKWORK_BASE_DATA_BACKEND_API_BASE_URL')),
  );
}

export function getSdkworkBaseDataBackendSdkClient(
  options: SdkworkBaseDataBackendSdkClientOptions = {},
): BaseDataBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkBaseDataBackendSdkClient(options);
  }
  if (!baseDataBackendClient) {
    baseDataBackendClient = createSdkworkBaseDataBackendSdkClient();
  }
  return baseDataBackendClient;
}

export function getSdkworkPromotionBackendSdkClient(
  options: SdkworkPromotionBackendSdkClientOptions = {},
): PromotionBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPromotionBackendSdkClient(options);
  }
  if (!promotionBackendClient) {
    promotionBackendClient = createSdkworkPromotionBackendSdkClient();
  }
  return promotionBackendClient;
}

export function getSdkworkPartnerBackendSdkClient(
  options: SdkworkPartnerBackendSdkClientOptions = {},
): PartnerBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPartnerBackendSdkClient(options);
  }
  if (!partnerBackendClient) {
    partnerBackendClient = createSdkworkPartnerBackendSdkClient();
  }
  return partnerBackendClient;
}

export function getSdkworkMessagingBackendSdkClient(
  options: SdkworkMessagingBackendSdkClientOptions = {},
): MessagingBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkMessagingBackendSdkClient(options);
  }
  if (!messagingBackendClient) {
    messagingBackendClient = createSdkworkMessagingBackendSdkClient();
  }
  return messagingBackendClient;
}

export type SdkworkDriveAdminStorageSdkClientOptions = CloudRouterBackendSdkClientOptions;

/**
 * Drive 存储管理（backend-admin）SDK client：基于 @sdkwork/drive-admin-storage-sdk
 * 生成客户端装配，接口契约来自 sdkwork-drive-pc-admin-core 的
 * `DriveAdminStorageSdkClient`。baseUrl 环境变量链与 drive backend client 一致。
 */
export function createSdkworkDriveAdminStorageSdkClient(
  options: SdkworkDriveAdminStorageSdkClientOptions = {},
): DriveAdminStorageSdkClient {
  const baseUrl = normalizeGeneratedSdkBaseUrl(
    options.backendBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_DRIVE_ADMIN_STORAGE_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_DRIVE_BACKEND_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
      ?? resolveSharedDependencySurfaceBaseUrl(BACKEND_API_PREFIX)
      ?? BACKEND_API_PREFIX,
    BACKEND_API_PREFIX,
  );
  const generatedClient = createDriveAdminStorageClient({
    authMode: 'dual-token',
    baseUrl,
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  });
  attachCloudRouterSdkSessionAuthBoundary(generatedClient as unknown as CloudRouterSdkClientWithHttp);
  return {
    metadata: { ...driveAdminStorageSdkMetadata, baseUrl },
    operations: driveAdminStorageOperations,
    async request<T>(request: DriveAdminStorageSdkRequest): Promise<T> {
      const operation = driveAdminStorageOperations[request.operationId];
      try {
        return await generatedClient.http.request<T>(
          resolveGeneratedSdkOperationPath(operation.path, request.pathParams),
          {
            method: operation.method,
            params: request.query,
            body: request.body,
            contentType: request.body === undefined ? undefined : 'application/json',
            signal: request.signal,
          },
        );
      } catch (error) {
        throw normalizeDriveAdminStorageSdkError(request.operationId, error);
      }
    },
    setTokenManager(manager) {
      generatedClient.setTokenManager(manager);
    },
  };
}

let driveAdminStorageClient: DriveAdminStorageSdkClient | null = null;

export function getSdkworkDriveAdminStorageSdkClient(
  options: SdkworkDriveAdminStorageSdkClientOptions = {},
): DriveAdminStorageSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkDriveAdminStorageSdkClient(options);
  }
  if (!driveAdminStorageClient) {
    driveAdminStorageClient = createSdkworkDriveAdminStorageSdkClient();
  }
  return driveAdminStorageClient;
}

export type SdkworkDriveBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

/**
 * Drive backend (admin) SDK client: the tenant-scoped management surface that
 * owns space and file governance (`spaces.admin.list`, `files.admin.list`).
 *
 * It mirrors the admin-storage client: the generated transport carries the
 * Cloud Router session auth boundary, and the caller receives the small
 * drive-owned `DriveBackendSdkClient` port the drive admin pages accept instead
 * of a generated client class.
 */
export function createSdkworkDriveBackendSdkClient(
  options: SdkworkDriveBackendSdkClientOptions = {},
): DriveBackendSdkClient {
  const baseUrl = normalizeGeneratedSdkBaseUrl(
    options.backendBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_DRIVE_BACKEND_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
      ?? resolveSharedDependencySurfaceBaseUrl(BACKEND_API_PREFIX)
      ?? BACKEND_API_PREFIX,
    BACKEND_API_PREFIX,
  );
  const generatedClient = createGeneratedDriveBackendClient({
    authMode: 'dual-token',
    baseUrl,
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  });
  attachCloudRouterSdkSessionAuthBoundary(generatedClient as unknown as CloudRouterSdkClientWithHttp);
  return {
    metadata: { ...driveBackendSdkMetadata, baseUrl },
    operations: driveBackendOperations,
    async request<T>(request: DriveBackendSdkRequest): Promise<T> {
      const operation = driveBackendOperations[request.operationId];
      try {
        return await generatedClient.http.request<T>(
          resolveGeneratedSdkOperationPath(operation.path, request.pathParams),
          {
            method: operation.method,
            params: request.query,
            body: request.body,
            contentType: request.body === undefined ? undefined : 'application/json',
            signal: request.signal,
          },
        );
      } catch (error) {
        throw normalizeDriveBackendSdkError(request.operationId, error);
      }
    },
    setTokenManager() {
      // The generated transport is already bound to the Cloud Router token
      // manager above; a host-side swap would bypass the session auth boundary.
    },
  };
}

let driveBackendClient: DriveBackendSdkClient | null = null;

export function getSdkworkDriveBackendSdkClient(
  options: SdkworkDriveBackendSdkClientOptions = {},
): DriveBackendSdkClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkDriveBackendSdkClient(options);
  }
  if (!driveBackendClient) {
    driveBackendClient = createSdkworkDriveBackendSdkClient();
  }
  return driveBackendClient;
}

export type SdkworkKnowledgebaseBackendSdkClientOptions = CloudRouterBackendSdkClientOptions;

/**
 * Knowledgebase backend (admin) SDK client.
 *
 * The storage center mounts the Knowledgebase-owned Provider administration
 * workspace. It receives the generated Knowledgebase backend client bound to
 * the CloudRouter session auth boundary rather than a second hand-written
 * transport. The Knowledgebase base URL may be configured independently when
 * its backend lives on another origin; otherwise it resolves through the same
 * shared gateway surface as the other dependency backend APIs.
 */
export function createSdkworkKnowledgebaseBackendSdkClient(
  options: SdkworkKnowledgebaseBackendSdkClientOptions = {},
): SdkworkKnowledgebaseBackendClient {
  const baseUrl = normalizeGeneratedSdkBaseUrl(
    options.backendBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_KNOWLEDGEBASE_BACKEND_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
      ?? resolveSharedDependencySurfaceBaseUrl(BACKEND_API_PREFIX)
      ?? BACKEND_API_PREFIX,
    BACKEND_API_PREFIX,
  );
  const generatedClient = createKnowledgebaseBackendClient({
    authMode: 'dual-token',
    baseUrl,
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  });
  attachCloudRouterSdkSessionAuthBoundary(generatedClient as unknown as CloudRouterSdkClientWithHttp);
  return generatedClient;
}

let knowledgebaseBackendClient: SdkworkKnowledgebaseBackendClient | null = null;

export function getSdkworkKnowledgebaseBackendSdkClient(
  options: SdkworkKnowledgebaseBackendSdkClientOptions = {},
): SdkworkKnowledgebaseBackendClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkKnowledgebaseBackendSdkClient(options);
  }
  if (!knowledgebaseBackendClient) {
    knowledgebaseBackendClient = createSdkworkKnowledgebaseBackendSdkClient();
  }
  return knowledgebaseBackendClient;
}

/** 替换操作路径中的 `{param}` 占位符（SDK 序列化职责，不做二次编码）。 */
function resolveGeneratedSdkOperationPath(
  path: string,
  pathParams?: Record<string, string | number>,
): string {
  if (!pathParams) {
    return path;
  }
  return Object.entries(pathParams).reduce(
    (resolved, [name, value]) => resolved.split(`{${name}}`).join(encodeURIComponent(String(value))),
    path,
  );
}

interface SdkProblemFields {
  status: number;
  title?: string;
  detail?: string;
  code?: number;
  traceId?: string;
}

function readSdkProblemFields(error: unknown): SdkProblemFields {
  const record = (error && typeof error === 'object' ? error : {}) as Record<string, unknown>;
  const numberValue = (key: string): number | undefined => {
    const value = record[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : typeof value === 'string' && Number.isFinite(Number(value))
        ? Number(value)
        : undefined;
  };
  const stringValue = (key: string): string | undefined => {
    const value = record[key];
    return typeof value === 'string' && value.trim() !== '' ? value : undefined;
  };
  return {
    status: numberValue('httpStatus') ?? numberValue('status') ?? 0,
    title: stringValue('title') ?? (typeof record.name === 'string' ? record.name : undefined),
    detail: stringValue('detail') ?? stringValue('message'),
    code: numberValue('businessCode') ?? numberValue('code'),
    traceId: stringValue('traceId') ?? stringValue('trace_id'),
  };
}

function normalizeDriveAdminStorageSdkError(
  operationId: DriveAdminStorageSdkRequest['operationId'],
  error: unknown,
): DriveAdminStorageSdkError {
  return new DriveAdminStorageSdkError({
    operationId,
    ...readSdkProblemFields(error),
  });
}

function normalizeDriveBackendSdkError(
  operationId: DriveBackendSdkRequest['operationId'],
  error: unknown,
): DriveBackendSdkError {
  return new DriveBackendSdkError({
    operationId,
    ...readSdkProblemFields(error),
  });
}

export function getSdkworkDriveAppSdkClient(
  options: SdkworkDriveAppSdkClientOptions = {},
): SdkworkDriveAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkDriveAppSdkClient(options);
  }
  const injected = readInjectedDriveAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!driveAppClient) {
    driveAppClient = createSdkworkDriveAppSdkClient();
  }
  return driveAppClient;
}

export function getSdkworkPartnerAppSdkClient(
  options: SdkworkPartnerAppSdkClientOptions = {},
): PartnerAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkPartnerAppSdkClient(options);
  }
  const injected = readInjectedPartnerAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!partnerAppClient) {
    partnerAppClient = createSdkworkPartnerAppSdkClient();
  }
  return partnerAppClient;
}

export function getSdkworkAccountAppSdkClient(
  options: SdkworkAccountAppSdkClientOptions = {},
): AccountAppClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkAccountAppSdkClient(options);
  }
  const injected = readInjectedAccountAppSdkClient();
  if (injected) {
    return attachCloudRouterSdkSessionAuthBoundary(injected);
  }
  if (!accountAppClient) {
    accountAppClient = createSdkworkAccountAppSdkClient();
  }
  return accountAppClient;
}

export function getSdkworkCatalogAppSdkClient(
  options: SdkworkCatalogAppSdkClientOptions = {},
): CatalogAppClient {
  if (hasRuntimeOverrides(options)) return createSdkworkCatalogAppSdkClient(options);
  const injected = readInjectedCatalogAppSdkClient();
  if (injected) return attachCloudRouterSdkSessionAuthBoundary(injected);
  if (!catalogAppClient) catalogAppClient = createSdkworkCatalogAppSdkClient();
  return catalogAppClient;
}

export function getSdkworkMembershipAppSdkClient(
  options: SdkworkMembershipAppSdkClientOptions = {},
): MembershipAppClient {
  if (hasRuntimeOverrides(options)) return createSdkworkMembershipAppSdkClient(options);
  const injected = readInjectedMembershipAppSdkClient();
  if (injected) return attachCloudRouterSdkSessionAuthBoundary(injected);
  if (!membershipAppClient) membershipAppClient = createSdkworkMembershipAppSdkClient();
  return membershipAppClient;
}

export function getSdkworkOrderAppSdkClient(
  options: SdkworkOrderAppSdkClientOptions = {},
): OrderAppClient {
  if (hasRuntimeOverrides(options)) return createSdkworkOrderAppSdkClient(options);
  const injected = readInjectedOrderAppSdkClient();
  if (injected) return attachCloudRouterSdkSessionAuthBoundary(injected);
  if (!orderAppClient) orderAppClient = createSdkworkOrderAppSdkClient();
  return orderAppClient;
}

export function getSdkworkPaymentAppSdkClient(
  options: SdkworkPaymentAppSdkClientOptions = {},
): PaymentAppClient {
  if (hasRuntimeOverrides(options)) return createSdkworkPaymentAppSdkClient(options);
  const injected = readInjectedPaymentAppSdkClient();
  if (injected) return attachCloudRouterSdkSessionAuthBoundary(injected);
  if (!paymentAppClient) paymentAppClient = createSdkworkPaymentAppSdkClient();
  return paymentAppClient;
}

export function getSdkworkPromotionAppSdkClient(
  options: SdkworkPromotionAppSdkClientOptions = {},
): PromotionAppClient {
  if (hasRuntimeOverrides(options)) return createSdkworkPromotionAppSdkClient(options);
  const injected = readInjectedPromotionAppSdkClient();
  if (injected) return attachCloudRouterSdkSessionAuthBoundary(injected);
  if (!promotionAppClient) promotionAppClient = createSdkworkPromotionAppSdkClient();
  return promotionAppClient;
}

export function getCloudRouterAiSdkClient(options: CloudRouterAiSdkClientOptions = {}): SdkworkAiClient {
  if (hasRuntimeOverrides(options)) {
    return createCloudRouterAiSdkClient(options);
  }
  const injected = readInjectedAiSdkClient();
  if (injected) {
    return injected;
  }
  const clientKey = createOpenGatewayClientKey();
  if (!aiClient || aiClientSessionKey !== clientKey) {
    aiClient = createCloudRouterAiSdkClient();
    aiClientSessionKey = clientKey;
  }
  return aiClient;
}

export function getSdkworkDriveOpenSdkClient(
  options: CloudRouterDriveOpenSdkClientOptions = {},
): SdkworkDriveOpenClient {
  if (hasRuntimeOverrides(options)) {
    return createSdkworkDriveOpenSdkClient(options);
  }
  const injected = readInjectedDriveOpenSdkClient();
  if (injected) {
    return injected;
  }
  if (!driveOpenClient) {
    driveOpenClient = createSdkworkDriveOpenSdkClient();
  }
  return driveOpenClient;
}

export function resetCloudRouterSdkClients(): void {
  resetCloudRouterEntrySdkClients();
  resetCloudRouterSdkClientCaches();
  syncCloudRouterGlobalTokenManagerFromStoredSession();
}

function resetCloudRouterSdkClientCaches(): void {
  appClient = null;
  backendClient = null;
  modelsBackendClient = null;
  appbaseAppClient = null;
  appbaseBackendClient = null;
  appstoreAppClient = null;
  appstoreBackendClient = null;
  deploymentsBackendClient = null;
  deploymentsAppClient = null;
  messagingAppClient = null;
  generationsAppClient = null;
  memoryAppClient = null;
  communityAppClient = null;
  agentAppClient = null;
  assetsAppClient = null;
  agentBackendClient = null;
  promptsBackendClient = null;
  skillsAppClient = null;
  pluginsAppClient = null;
  mcpAppClient = null;
  skillsBackendClient = null;
  mcpBackendClient = null;
  memoryBackendClient = null;
  pluginsBackendClient = null;
  driveAppClient = null;
  knowledgebaseBackendClient = null;
  membershipBackendClient = null;
  courseBackendClient = null;
  paymentBackendClient = null;
  baseDataBackendClient = null;
  promotionBackendClient = null;
  partnerBackendClient = null;
  messagingBackendClient = null;
  aiotBackendClient = null;
  aiotAppClient = null;
  sandboxAppClient = null;
  accountAppClient = null;
  catalogAppClient = null;
  membershipAppClient = null;
  orderAppClient = null;
  paymentAppClient = null;
  promotionAppClient = null;
  aiClient = null;
  aiClientSessionKey = undefined;
  driveOpenClient = null;
  feedsOpenClient = null;
}

/**
 * Creates an isolated dual-token manager for a short-lived application
 * credential (for example the pair returned by IAM `appAccessTokens.create`).
 *
 * The returned manager never reads or mutates the portal's global TokenManager,
 * so a diagnostic call made with an application credential cannot leak into or
 * replace the signed-in operator's session.
 */
export function createCloudRouterDualTokenManager(tokens: {
  accessToken: string;
  authToken: string;
}): AuthTokenManager {
  return createTokenManager({
    accessToken: tokens.accessToken,
    authToken: tokens.authToken,
  });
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
      resetCloudRouterIamRuntimeAfterSessionAuthError();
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

function attachCloudRouterSdkSessionAuthBoundary<TClient extends CloudRouterSdkClientWithHttp>(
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

function resetCloudRouterIamRuntimeAfterSessionAuthError(): void {
  resetCloudRouterIamRuntime();
}

function normalizeBrowserLocationPathname(pathname: string | undefined): string {
  const normalized = pathname?.trim();
  if (!normalized) {
    return '/';
  }
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

export function createCloudRouterAppSdkModelExample(modelId: string, nodeEnvReference = 'process.env'): string {
  const sdk = MODELS_APP_SDK_REFERENCE_METADATA;
  const apiKeyProperty = 'api' + 'Key';
  return [
    `import { ${sdk.name} } from '${sdk.packageName}';`,
    '',
    `const client = new ${sdk.name}({`,
    `  baseUrl: '${sdk.apiPrefix}',`,
    `  ${apiKeyProperty}: ${nodeEnvReference}.CLOUD_API_KEY,`,
    '});',
    '',
    'async function main() {',
    '  const params = {',
    `    q: ${JSON.stringify(modelId)},`,
    '    limit: 1',
    '  };',
    '  const response = await client.ai.models.list(params);',
    '  return response;',
    '}',
    '',
    'main();',
  ].join('\n');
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

function buildBackendConfig(options: CloudRouterBackendSdkClientOptions): SdkworkBackendConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.backendBaseUrl ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL') ?? BACKEND_API_PREFIX,
      BACKEND_API_PREFIX,
    ),
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildModelsBackendConfig(options: ModelsBackendSdkClientOptions): SdkworkBackendConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.backendBaseUrl
        ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_MODELS_BACKEND_API_BASE_URL')
        ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
        ?? BACKEND_API_PREFIX,
      BACKEND_API_PREFIX,
    ),
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildModelsAppConfig(options: ModelsAppSdkClientOptions): SdkworkAppConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.appBaseUrl
        ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_MODELS_APP_API_BASE_URL')
        ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_APP_API_BASE_URL')
        ?? APP_API_PREFIX,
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

function buildMessagingAppConfig(options: SdkworkMessagingAppSdkClientOptions): MessagingAppConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      resolveRequiredMessagingAppBaseUrl(options),
      APP_API_PREFIX,
    ),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

export function resolveRequiredMessagingAppBaseUrl(options: SdkworkMessagingAppSdkClientOptions): string {
  const configured = options.appBaseUrl
    ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_MESSAGING_APP_API_BASE_URL')
    ?? deriveDependencySurfaceBaseUrl('PORTAL_PUBLIC_SDK_BASE_URL', APP_API_PREFIX)
    ?? resolveSharedDependencySurfaceBaseUrl(APP_API_PREFIX);
  return configured || APP_API_PREFIX;
}

function buildAppbaseBackendConfig(options: SdkworkAppbaseBackendSdkClientOptions): SdkworkAppbaseBackendConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      resolveRequiredAppbaseBackendBaseUrl(options),
      BACKEND_API_PREFIX,
    ),
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

export function resolveRequiredAppbaseBackendBaseUrl(options: SdkworkAppbaseBackendSdkClientOptions): string {
  return options.backendBaseUrl
    ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_APPBASE_BACKEND_API_BASE_URL')
    ?? deriveDependencySurfaceBaseUrl('PORTAL_PUBLIC_SDK_BASE_URL', BACKEND_API_PREFIX)
    ?? resolveSharedDependencySurfaceBaseUrl(BACKEND_API_PREFIX)
    ?? BACKEND_API_PREFIX;
}

function buildGenerationsAppConfig(options: SdkworkGenerationsAppSdkClientOptions): SdkworkGenerationsAppConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.appBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_GENERATIONS_APP_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_GENERATIONS_PC_APP_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_APP_API_BASE_URL')
      ?? resolveSharedDependencySurfaceBaseUrl(APP_API_PREFIX)
      ?? APP_API_PREFIX,
      APP_API_PREFIX,
    ),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildMemoryAppConfig(options: SdkworkMemoryAppSdkClientOptions): SdkworkMemoryAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_MEMORY_APP_API_BASE_URL') as SdkworkMemoryAppConfig;
}

function buildCommunityAppConfig(options: SdkworkCommunityAppSdkClientOptions): SdkworkCommunityAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_COMMUNITY_APP_API_BASE_URL') as SdkworkCommunityAppConfig;
}

function buildDeploymentsAppConfig(options: SdkworkDeploymentsAppSdkClientOptions): SdkworkDeployAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_DEPLOYMENTS_APP_API_BASE_URL') as SdkworkDeployAppConfig;
}

function buildAppstoreAppConfig(options: SdkworkAppstoreAppSdkClientOptions): SdkworkAppstoreAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_APPSTORE_APP_API_BASE_URL') as SdkworkAppstoreAppConfig;
}

function buildPromptsAppConfig(options: SdkworkPromptsAppSdkClientOptions): SdkworkPromptsAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_PROMPTS_APP_API_BASE_URL') as SdkworkPromptsAppConfig;
}

function buildSkillsAppConfig(options: SdkworkSkillsAppSdkClientOptions): SdkworkSkillsAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_SKILLS_APP_API_BASE_URL') as SdkworkSkillsAppConfig;
}

function buildPluginsAppConfig(
  options: SdkworkPluginsAppSdkClientOptions,
): SdkworkPluginsAppConfig {
  return buildDependencyAppConfig(
    options,
    'VITE_SDKWORK_PLUGINS_APP_API_BASE_URL',
  ) as SdkworkPluginsAppConfig;
}

function buildMcpAppConfig(options: SdkworkMcpAppSdkClientOptions): SdkworkMcpAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_MCP_APP_API_BASE_URL') as SdkworkMcpAppConfig;
}

function buildAgentAppConfig(options: SdkworkAgentAppSdkClientOptions): SdkworkAgentAppConfig {
  return {
  // @sdkwork/agents-app-sdk performs its own transport-base normalization and
  // rejects an empty config.baseUrl before stripping the app-api prefix.
  // Preserve the canonical same-origin surface URL here instead of pre-stripping
  // it to an empty transport root via normalizeGeneratedSdkBaseUrl; the factory
  // owns the `'/'` (standalone) and `;`-joined family (cloud) authored shapes.
    baseUrl: resolveDependencyAppSurfaceBaseUrl(options, 'VITE_SDKWORK_AGENT_APP_API_BASE_URL'),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildAssetsAppConfig(options: SdkworkAssetsAppSdkClientOptions): SdkworkAssetsAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_ASSETS_APP_API_BASE_URL') as SdkworkAssetsAppConfig;
}

function buildAgentBackendConfig(options: SdkworkAgentBackendSdkClientOptions): SdkworkAgentBackendConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.backendBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_AGENT_BACKEND_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
      ?? BACKEND_API_PREFIX,
      BACKEND_API_PREFIX,
    ),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildPromptsBackendConfig(options: SdkworkPromptsBackendSdkClientOptions): SdkworkPromptsBackendConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.backendBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_PROMPTS_BACKEND_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_PROMPTS_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
      ?? BACKEND_API_PREFIX,
      BACKEND_API_PREFIX,
    ),
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function buildDriveAppConfig(options: SdkworkDriveAppSdkClientOptions): SdkworkDriveAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_DRIVE_APP_API_BASE_URL') as SdkworkDriveAppConfig;
}

function buildDependencyBackendConfig(
  options: CloudRouterBackendSdkClientOptions,
  baseUrlEnvName: string,
): SdkworkBackendConfig {
  return {
    baseUrl: resolveCloudRouterDependencyBackendBaseUrl(baseUrlEnvName, options.backendBaseUrl),
    platform: options.platform ?? 'web-admin',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

/**
 * Resolves the backend base URL for a dependency SDK family: explicit value,
 * then the family env var, then the portal backend env var, then
 * `PORTAL_PUBLIC_SDK_BASE_URL` + prefix, then the same-origin prefix.
 */
export function resolveCloudRouterDependencyBackendBaseUrl(
  baseUrlEnvName: string,
  explicitBaseUrl?: string,
): string {
  return normalizeGeneratedSdkBaseUrl(
    explicitBaseUrl
      ?? readCloudRouterRuntimeEnv(baseUrlEnvName)
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_BACKEND_API_BASE_URL')
      ?? deriveDependencySurfaceBaseUrl('PORTAL_PUBLIC_SDK_BASE_URL', BACKEND_API_PREFIX)
      ?? resolveSharedDependencySurfaceBaseUrl(BACKEND_API_PREFIX)
      ?? BACKEND_API_PREFIX,
    BACKEND_API_PREFIX,
  );
}

function buildAccountAppConfig(options: SdkworkAccountAppSdkClientOptions): AccountAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_ACCOUNT_APP_API_BASE_URL');
}

function buildPartnerAppConfig(options: SdkworkPartnerAppSdkClientOptions): PartnerAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_PARTNER_APP_API_BASE_URL');
}

function buildCatalogAppConfig(options: SdkworkCatalogAppSdkClientOptions): CatalogAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_CATALOG_APP_API_BASE_URL');
}

function buildMembershipAppConfig(options: SdkworkMembershipAppSdkClientOptions): MembershipAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_MEMBERSHIP_APP_API_BASE_URL');
}

function buildOrderAppConfig(options: SdkworkOrderAppSdkClientOptions): OrderAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_ORDER_APP_API_BASE_URL');
}

function buildPaymentAppConfig(options: SdkworkPaymentAppSdkClientOptions): PaymentAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_PAYMENT_APP_API_BASE_URL');
}

function buildPromotionAppConfig(options: SdkworkPromotionAppSdkClientOptions): PromotionAppConfig {
  return buildDependencyAppConfig(options, 'VITE_SDKWORK_PROMOTION_APP_API_BASE_URL');
}

function resolveDependencyAppSurfaceBaseUrl(
  options: CloudRouterAppSdkClientOptions,
  baseUrlEnvName: string,
): string {
  // A dependency app-api client that resolves the canonical prefix itself
  // (`@sdkwork/agents-app-sdk` rejects an empty base and strips `/app/v3/api`
  // on its own) must receive ONE canonical surface URL. The standalone browser
  // document authors `'/'` and a cloud document authors a `;`-joined domain
  // family (BROWSER_RUNTIME_ENV_SPEC §5.1); neither shape survives the
  // transport-root reduction `normalizeGeneratedSdkBaseUrl` applies for the
  // sibling factories, and `'/'` folds to an empty base the agents client
  // refuses to construct.
  const canonicalSurfaceBaseUrl = resolveCanonicalDependencySurfaceBaseUrl(
    options.appBaseUrl
      ?? readCloudRouterRuntimeEnv(baseUrlEnvName)
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_APP_API_BASE_URL'),
    APP_API_PREFIX,
  );
  return canonicalSurfaceBaseUrl
    ?? deriveDependencySurfaceBaseUrl('PORTAL_PUBLIC_SDK_BASE_URL', APP_API_PREFIX)
    ?? resolveSharedDependencySurfaceBaseUrl(APP_API_PREFIX)
    ?? APP_API_PREFIX;
}

function buildDependencyAppConfig(
  options: CloudRouterAppSdkClientOptions,
  baseUrlEnvName: string,
): SdkworkAppConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      resolveDependencyAppSurfaceBaseUrl(options, baseUrlEnvName),
      APP_API_PREFIX,
    ),
    platform: options.platform ?? 'web',
    tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager),
    timeout: options.timeout,
  };
}

function deriveDependencySurfaceBaseUrl(rootEnvName: string, apiPrefix: string): string | undefined {
  const root = readCloudRouterRuntimeEnv(rootEnvName)?.replace(/\/+$/g, '');
  if (!root) {
    return undefined;
  }
  const prefix = apiPrefix.startsWith('/') ? apiPrefix : `/${apiPrefix}`;
  return `${root}${prefix}`;
}

function buildAiConfig(options: CloudRouterAiSdkClientOptions): SdkworkAiConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.aiBaseUrl ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_OPEN_API_BASE_URL') ?? OPEN_API_PREFIX,
      OPEN_API_PREFIX,
    ),
    apiKey: options.apiKey,
    platform: options.platform ?? 'web-open',
    timeout: options.timeout,
  };
}

function buildDriveOpenConfig(options: CloudRouterDriveOpenSdkClientOptions): SdkworkDriveOpenConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.driveOpenBaseUrl
        ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_DRIVE_OPEN_API_BASE_URL')
        ?? DRIVE_OPEN_API_PREFIX,
      DRIVE_OPEN_API_PREFIX,
    ),
    timeout: options.timeout,
  };
}

function buildFeedsOpenConfig(options: CloudRouterFeedsOpenSdkClientOptions): SdkworkFeedsOpenConfig {
  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(
      options.feedsBaseUrl
        ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_FEEDS_OPEN_API_BASE_URL')
        ?? FEEDS_OPEN_API_PREFIX,
      FEEDS_OPEN_API_PREFIX,
    ),
    platform: options.platform ?? 'pc',
    timeout: options.timeout,
  };
}

function hasRuntimeOverrides(
  options:
    | CloudRouterAppSdkClientOptions
    | CloudRouterBackendSdkClientOptions
    | SdkworkAppbaseAppSdkClientOptions
    | SdkworkAppbaseBackendSdkClientOptions
    | SdkworkGenerationsAppSdkClientOptions
    | SdkworkMemoryAppSdkClientOptions
    | SdkworkCommunityAppSdkClientOptions
    | SdkworkPromptsAppSdkClientOptions
    | SdkworkSkillsAppSdkClientOptions
    | SdkworkPluginsAppSdkClientOptions
    | SdkworkMcpAppSdkClientOptions
    | SdkworkAgentAppSdkClientOptions
    | SdkworkAssetsAppSdkClientOptions
    | SdkworkAgentBackendSdkClientOptions
    | SkillsBackendSdkClientOptions
    | McpBackendSdkClientOptions
    | MemoryBackendSdkClientOptions
    | PluginsBackendSdkClientOptions
    | SdkworkMembershipBackendSdkClientOptions
    | SdkworkPaymentBackendSdkClientOptions
    | SdkworkPromotionBackendSdkClientOptions
    | SdkworkPartnerBackendSdkClientOptions
    | SdkworkDriveAppSdkClientOptions
    | SdkworkAccountAppSdkClientOptions
    | SdkworkCatalogAppSdkClientOptions
    | SdkworkMembershipAppSdkClientOptions
    | SdkworkOrderAppSdkClientOptions
    | SdkworkPaymentAppSdkClientOptions
    | SdkworkPromotionAppSdkClientOptions
    | SdkworkMessagingAppSdkClientOptions
    | CloudRouterAiSdkClientOptions,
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

export function getCloudRouterBootstrapAccessToken(): string | undefined {
  return readBootstrapAccessTokenFromProcessEnv();
}

export function prepareCloudRouterCredentialEntryTokens(): void {
  const storedSession = loadStoredAppSessionToken();
  if (storedSession?.authToken && storedSession.accessToken) {
    return;
  }

  prepareCredentialEntryTokens(getCloudRouterGlobalTokenManager(), readBootstrapAccessTokenFromProcessEnv);
  resetCloudRouterSdkClientCaches();
}

function readBootstrapAccessToken(): string | undefined {
  return readBootstrapAccessTokenFromProcessEnv();
}

function readStoredAuthTokens(): AuthTokens {
  const stored = loadStoredAppSessionToken();
  const tokens: AuthTokens = {
    ...(stored?.accessToken ? { accessToken: stored.accessToken } : {}),
    ...(stored?.authToken ? { authToken: stored.authToken } : {}),
    ...(stored?.refreshToken ? { refreshToken: stored.refreshToken } : {}),
  };
  if (!tokens.accessToken) {
    const bootstrapAccessToken = readBootstrapAccessToken();
    if (bootstrapAccessToken) {
      tokens.accessToken = bootstrapAccessToken;
    }
  }
  return tokens;
}

function createOpenGatewayClientKey(): string {
  return [
    readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_OPEN_API_BASE_URL') ?? OPEN_API_PREFIX,
    OPEN_API_PREFIX,
  ].join(':');
}

function readInjectedAppSdkClient(): CloudRouterAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedBackendSdkClient(): CloudRouterBackendSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_CLOUDROUTER_ROUTER_BACKEND_SDK_CLIENT__ ?? undefined;
}

function readInjectedAppbaseAppSdkClient(): SdkworkAppbaseAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_APPBASE_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAppbaseBackendSdkClient(): SdkworkAppbaseBackendSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_APPBASE_BACKEND_SDK_CLIENT__ ?? undefined;
}

function readInjectedMessagingAppSdkClient(): SdkworkMessagingAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_MESSAGING_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedGenerationsAppSdkClient(): SdkworkGenerationsAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_GENERATIONS_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedMemoryAppSdkClient(): SdkworkMemoryAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_MEMORY_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedCommunityAppSdkClient(): SdkworkCommunityAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_COMMUNITY_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAgentAppSdkClient(): SdkworkAgentAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_AGENT_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAssetsAppSdkClient(): SdkworkAssetsAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_ASSETS_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAgentBackendSdkClient(): SdkworkAgentBackendSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_AGENT_BACKEND_SDK_CLIENT__ ?? undefined;
}

function readInjectedDriveAppSdkClient(): SdkworkDriveAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_DRIVE_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAccountAppSdkClient(): SdkworkAccountAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_ACCOUNT_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedPartnerAppSdkClient(): PartnerAppClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_PARTNER_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedCatalogAppSdkClient(): SdkworkCatalogAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_CATALOG_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedMembershipAppSdkClient(): SdkworkMembershipAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_MEMBERSHIP_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedOrderAppSdkClient(): SdkworkOrderAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_ORDER_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedPaymentAppSdkClient(): SdkworkPaymentAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_PAYMENT_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedPromotionAppSdkClient(): SdkworkPromotionAppSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_PROMOTION_APP_SDK_CLIENT__ ?? undefined;
}

function readInjectedAiSdkClient(): CloudRouterAiSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_CLOUDROUTER_ROUTER_AI_SDK_CLIENT__ ?? undefined;
}

function readInjectedDriveOpenSdkClient(): CloudRouterDriveOpenSdkClient | undefined {
  return (globalThis as CloudRouterSdkRuntimeHost).__SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__ ?? undefined;
}

registerCloudRouterEntrySdkResetListener(resetCloudRouterSdkClientCaches);

subscribeStoredAppSessionChange(() => {
  syncCloudRouterGlobalTokenManagerFromStoredSession();
});
