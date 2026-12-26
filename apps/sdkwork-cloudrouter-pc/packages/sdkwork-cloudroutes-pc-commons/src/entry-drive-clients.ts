import {
  createDriveAppClient,
  type SdkworkAppConfig as DriveAppConfig,
  type SdkworkDriveAppClient,
} from '@sdkwork/drive-app-sdk';
import {
  createClient as createDriveOpenClient,
  type SdkworkCustomClient as DriveOpenClient,
  type SdkworkConfig as DriveOpenConfig,
} from '@sdkwork/drive-sdk';
import {
  attachCloudRouterSdkSessionAuthBoundary,
  getCloudRouterGlobalTokenManager,
} from './entry-sdk-clients.ts';
import { normalizeGeneratedSdkBaseUrl, resolveSharedDependencySurfaceBaseUrl } from './sdk-base-url.ts';
import { readCloudRouterRuntimeEnv } from './utils/env.ts';

const APP_API_PREFIX = '/app/v3/api';
const DRIVE_OPEN_API_PREFIX = '/open/v3/api';

export interface EntryDriveAppSdkClientOptions {
  appBaseUrl?: string;
  platform?: string;
  tokenManager?: ReturnType<typeof getCloudRouterGlobalTokenManager>;
  timeout?: number;
}

export interface EntryDriveOpenSdkClientOptions {
  driveOpenBaseUrl?: string;
  timeout?: number;
}

let driveAppClient: SdkworkDriveAppClient | null = null;
let driveOpenClient: DriveOpenClient | null = null;

function buildDriveAppConfig(options: EntryDriveAppSdkClientOptions = {}): DriveAppConfig {
  const baseUrl = normalizeGeneratedSdkBaseUrl(
    options.appBaseUrl
      ?? readCloudRouterRuntimeEnv('VITE_SDKWORK_DRIVE_APP_API_BASE_URL')
      ?? readCloudRouterRuntimeEnv('VITE_CLOUDROUTER_APP_API_BASE_URL')
      ?? resolveSharedDependencySurfaceBaseUrl(APP_API_PREFIX)
      ?? APP_API_PREFIX,
    APP_API_PREFIX,
  );
  return {
    baseUrl,
    platform: options.platform ?? 'web',
    tokenManager: options.tokenManager ?? getCloudRouterGlobalTokenManager(),
    timeout: options.timeout,
  };
}

function buildDriveOpenConfig(options: EntryDriveOpenSdkClientOptions = {}): DriveOpenConfig {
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

export function getEntryDriveAppSdkClient(
  options: EntryDriveAppSdkClientOptions = {},
): SdkworkDriveAppClient {
  if (Object.keys(options).length > 0) {
    return attachCloudRouterSdkSessionAuthBoundary(createDriveAppClient(buildDriveAppConfig(options)));
  }
  if (!driveAppClient) {
    driveAppClient = attachCloudRouterSdkSessionAuthBoundary(createDriveAppClient(buildDriveAppConfig()));
  }
  return driveAppClient;
}

export function getEntryDriveOpenSdkClient(
  options: EntryDriveOpenSdkClientOptions = {},
): DriveOpenClient {
  if (Object.keys(options).length > 0) {
    return createDriveOpenClient(buildDriveOpenConfig(options));
  }
  if (!driveOpenClient) {
    driveOpenClient = createDriveOpenClient(buildDriveOpenConfig());
  }
  return driveOpenClient;
}
