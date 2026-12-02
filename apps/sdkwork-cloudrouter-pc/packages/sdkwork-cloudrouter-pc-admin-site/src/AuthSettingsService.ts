import type { AdminAuthSettingsUpdateRequest } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { getCloudRouterBackendSdkClient } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  ensureSdkworkApiSuccess,
  loadOauthQrResourceAccountCatalog,
  readApiRecord,
  type ApiRecord,
  type OauthQrResourceAccountCatalog,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

export async function fetchCloudRouterAuthSettings(): Promise<ApiRecord> {
  const result = await getCloudRouterBackendSdkClient().system.auth.settings.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load Cloud Router auth settings');
  return readApiRecord(result);
}

export async function updateCloudRouterAuthSettings(
  input: AdminAuthSettingsUpdateRequest,
): Promise<ApiRecord> {
  const result = await getCloudRouterBackendSdkClient().system.auth.settings.update(input);
  ensureSdkworkApiSuccess(result, 'Unable to update Cloud Router auth settings');
  return readApiRecord(result);
}

/**
 * Loads the OAuth-managed WeChat accounts a QR channel can associate.
 *
 * The catalog is the same IAM resource-account list the OAuth admin pages
 * maintain, so scan login selects an existing official account or mini program
 * instead of asking the operator to re-enter AppID and secret material.
 */
export function loadCloudRouterAuthQrAccounts(): Promise<OauthQrResourceAccountCatalog> {
  return loadOauthQrResourceAccountCatalog();
}
