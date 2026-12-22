import {
  ensureSdkworkApiSuccess,
  getCloudRouterAppSdkClient,
  getSdkworkAppbaseAppSdkClient,
  readApiRecord,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

export async function fetchCloudRouterAuthRuntimeSettings(): Promise<ApiRecord> {
  const result = await getCloudRouterAppSdkClient().iam.auth.runtime.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load Cloud Router auth runtime settings');
  return readApiRecord(result);
}

/**
 * Reads the IAM login-entry and account-scope policy for this application.
 *
 * CloudRouter's own auth runtime document owns the legacy login-method
 * switches. IAM owns the per-application SSO policy (`auth.loginEntry`) and
 * login-verification policy (`accountScopePolicy`), resolving the target
 * application's row first and falling back to the global deployment policy
 * when the application has none. When authorizing a native client, `clientId`
 * names that relying party so the hosted page reads its application instead
 * of CloudRouter's own.
 */
export async function fetchCloudRouterIamRuntimeSettings(clientId?: string): Promise<ApiRecord> {
  const client = getSdkworkAppbaseAppSdkClient();
  const normalizedClientId = clientId?.trim();
  // The hosted OAuth authorize page runs on CloudRouter's origin, so the
  // caller's bootstrap token names CloudRouter as the application. Resolve the
  // relying party's deployed application when this page is authorizing a
  // native client: its login policy, not the platform's, decides which account
  // types the browser login offers.
  const result = normalizedClientId
    ? await client.http.request<Record<string, unknown>>(
        `/app/v3/api/system/iam/runtime?client_id=${encodeURIComponent(normalizedClientId)}`,
        { accessTokenOnly: true, method: "GET", sdkworkUnwrapKind: "item" },
      )
    : await client.system.iam.runtime.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load IAM login entry settings');
  return readApiRecord(result);
}

export async function fetchCloudRouterAuthVerificationPolicy(): Promise<ApiRecord> {
  const result = await getSdkworkAppbaseAppSdkClient().system.iam.verificationPolicy.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load Cloud Router auth verification policy');
  return readApiRecord(result);
}
