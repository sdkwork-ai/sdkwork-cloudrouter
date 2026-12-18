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
 * Reads the IAM login-entry policy for this application.
 *
 * CloudRouter's own auth runtime document owns the legacy login-method
 * switches. The IAM deployment owns the per-application SSO policy and
 * resolves it as `auth.loginEntry`; the login surface must honour that value
 * or an application switched to SSO would keep rendering local credentials.
 */
export async function fetchCloudRouterIamRuntimeSettings(): Promise<ApiRecord> {
  const result = await getSdkworkAppbaseAppSdkClient().system.iam.runtime.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load IAM login entry settings');
  return readApiRecord(result);
}

export async function fetchCloudRouterAuthVerificationPolicy(): Promise<ApiRecord> {
  const result = await getSdkworkAppbaseAppSdkClient().system.iam.verificationPolicy.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load Cloud Router auth verification policy');
  return readApiRecord(result);
}
