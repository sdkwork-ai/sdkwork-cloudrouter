import {
  createSdkworkAppbasePcAuthRuntime,
  type SdkworkAppbasePcAuthRuntimeComposition,
  type SdkworkAppbasePcAuthRuntimeSdkClient,
} from '@sdkwork/auth-runtime-pc-react/appbasePcAuthRuntime';
import {
  type IamRuntime,
} from '@sdkwork/iam-runtime';
import {
  clearStoredAppSessionToken,
  isStoredAppSessionIdentityCurrent,
  loadStoredAppSessionToken,
  readStoredAppSessionIdentity,
  storeAppSessionFromResult,
  toPortalIamBridgeSession,
} from './app-session-token.ts';
import {
  bindCloudRouterIamSessionProjection,
  patchCloudRouterIamContextStore,
} from './iam-runtime-session-projection.ts';
import type { PortalIamBridgeSession } from './portal-session-types.ts';
import {
  APP_API_PREFIX,
  getCloudRouterAppSdkClient,
  getCloudRouterGlobalTokenManager,
  getSdkworkAppbaseAppSdkClient,
  prepareCloudRouterCredentialEntryTokens,
  getSdkworkAccountAppSdkClient,
  getSdkworkCatalogAppSdkClient,
  getSdkworkDriveAppSdkClient,
  getSdkworkGenerationsAppSdkClient,
  getSdkworkMembershipAppSdkClient,
  getSdkworkMemoryAppSdkClient,
  getSdkworkMessagingAppSdkClient,
  getSdkworkPromptsAppSdkClient,
  getSdkworkSkillsAppSdkClient,
  getSdkworkAgentAppSdkClient,
  getSdkworkAssetsAppSdkClient,
  getSdkworkOrderAppSdkClient,
  getSdkworkPaymentAppSdkClient,
  getSdkworkPromotionAppSdkClient,
  resetCloudRouterSdkClients,
} from './sdk-clients.ts';
import { resetCloudRouterMessagingVerificationService } from './messaging-verification-service.ts';
import { clearDriveMediaCaches } from './drive-media.ts';
import { normalizeGeneratedSdkBaseUrl, resolveSharedDependencySurfaceBaseUrl } from './sdk-base-url.ts';
import { readCloudRouterRuntimeEnv } from './utils/env.ts';
import { resolveCloudRouterDeployApplicationId } from './deploy-application-id.ts';
import { registerCloudRouterIamRuntimeResetListener } from './iam-runtime-reset.ts';

let runtimeComposition: SdkworkAppbasePcAuthRuntimeComposition | null = null;

export function createCloudRouterIamRuntime(): IamRuntime {
  return createCloudRouterIamRuntimeComposition().runtime;
}

export function createCloudRouterIamRuntimeComposition(): SdkworkAppbasePcAuthRuntimeComposition {
  const tokenManager = getCloudRouterGlobalTokenManager();
  const composition = createSdkworkAppbasePcAuthRuntime({
    app: {
      appId: resolveCloudRouterDeployApplicationId(),
      deploymentMode: readIamDeploymentMode() ?? 'saas',
      environment: readIamEnvironment() ?? 'dev',
      platform: 'pc',
    },
    baseUrls: {
      appbaseAppApiBaseUrl: resolveAppbaseAppApiBaseUrl(),
    },
    createAppbaseAppClient: getSdkworkAppbaseAppSdkClient,
    credentialEntry: {
      prepareTokens: prepareCloudRouterCredentialEntryTokens,
    },
    hooks: {
      onSessionChanged: () => {
        resetCloudRouterMessagingVerificationService();
        clearDriveMediaCaches();
        resetCloudRouterSdkClients();
      },
    },
    sdkClients: [
      getCloudRouterAppSdkClient(),
      getSdkworkDriveAppSdkClient(),
      getSdkworkGenerationsAppSdkClient(),
      getSdkworkMemoryAppSdkClient(),
      getSdkworkMessagingAppSdkClient(),
      getSdkworkPromptsAppSdkClient(),
      getSdkworkSkillsAppSdkClient(),
      getSdkworkAgentAppSdkClient(),
      getSdkworkAssetsAppSdkClient(),
      getSdkworkAccountAppSdkClient(),
      getSdkworkCatalogAppSdkClient(),
      getSdkworkMembershipAppSdkClient(),
      getSdkworkOrderAppSdkClient(),
      getSdkworkPaymentAppSdkClient(),
      getSdkworkPromotionAppSdkClient(),
    ] as SdkworkAppbasePcAuthRuntimeSdkClient[],
    sessionBridge: {
      clearSession: clearCloudRouterIamRuntimeSession,
      commitSession: (session) => commitCloudRouterIamRuntimeSession(session),
      readSession: () => toPortalIamBridgeSession(loadStoredAppSessionToken()),
    },
    sessionAuth: {
      captureRequestSession: () => readStoredAppSessionIdentity(),
      isRequestSessionCurrent: (capturedSession) =>
        isStoredAppSessionIdentityCurrent(capturedSession),
    },
    tokenManager,
  });

  patchCloudRouterIamContextStore(composition.contextStore as import('@sdkwork/iam-runtime').IamContextStore);
  bindCloudRouterIamSessionProjection(composition.runtime);

  return composition;
}

export function getCloudRouterIamRuntime(): IamRuntime {
  return getCloudRouterIamRuntimeComposition().runtime;
}

export function getCloudRouterIamRuntimeComposition(): SdkworkAppbasePcAuthRuntimeComposition {
  if (!runtimeComposition) {
    runtimeComposition = createCloudRouterIamRuntimeComposition();
  }
  return runtimeComposition;
}

export function resetCloudRouterIamRuntime(): void {
  runtimeComposition = null;
  clearDriveMediaCaches();
  resetCloudRouterMessagingVerificationService();
}

registerCloudRouterIamRuntimeResetListener(() => {
  runtimeComposition = null;
  clearDriveMediaCaches();
  resetCloudRouterMessagingVerificationService();
});

function clearCloudRouterIamRuntimeSession(): void {
  clearStoredAppSessionToken();
  clearDriveMediaCaches();
  resetCloudRouterMessagingVerificationService();
  resetCloudRouterSdkClients();
}

function commitCloudRouterIamRuntimeSession(session: unknown): PortalIamBridgeSession | undefined {
  const stored = storeAppSessionFromResult(session);
  clearDriveMediaCaches();
  resetCloudRouterMessagingVerificationService();
  resetCloudRouterSdkClients();
  return toPortalIamBridgeSession(stored) ?? undefined;
}

function resolveAppbaseAppApiBaseUrl(): string {
  return normalizeGeneratedSdkBaseUrl(
    readCloudRouterRuntimeEnv('VITE_SDKWORK_APPBASE_APP_API_BASE_URL')
    ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_APP_API_BASE_URL')
    ?? resolveSharedDependencySurfaceBaseUrl(APP_API_PREFIX)
    ?? APP_API_PREFIX,
    APP_API_PREFIX,
  );
}

function readIamDeploymentMode(): 'local' | 'private' | 'saas' | undefined {
  const value = readCloudRouterRuntimeEnv('VITE_SDKWORK_DEPLOYMENT_MODE')?.trim().toLowerCase();
  return value === 'local' || value === 'private' || value === 'saas' ? value : undefined;
}

function readIamEnvironment(): 'dev' | 'prod' | 'test' | undefined {
  const value = readCloudRouterRuntimeEnv('VITE_SDKWORK_ENVIRONMENT')?.trim().toLowerCase();
  return value === 'dev' || value === 'prod' || value === 'test' ? value : undefined;
}
