import { useEffect, useState } from 'react';

import type { SdkworkIamH5AuthRuntimeConfig } from '@sdkwork/iam-h5-auth';
import type { IamH5RuntimeService } from '@sdkwork/iam-h5-core';
import { getCloudRouterH5AppSdkClient } from '@sdkwork/cloudrouter-h5-core/console';

/**
 * Load the operator-published Cloud Router auth policy for the H5 surfaces.
 *
 * The endpoint is anonymous, so a signed-out visitor can resolve the flows
 * before any credential exists. A read failure falls back to `undefined`, which
 * makes the shared IAM screen keep its historical (unconfigured) behavior
 * instead of rendering an empty auth page.
 */
export function useCloudRouterH5AuthRuntimeConfig(
  iamRuntime?: IamH5RuntimeService,
): SdkworkIamH5AuthRuntimeConfig | undefined {
  const [runtimeConfig, setRuntimeConfig] = useState<SdkworkIamH5AuthRuntimeConfig | undefined>();

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getCloudRouterH5AppSdkClient().iam.auth.runtime.retrieve(),
      iamRuntime
        ? iamRuntime.service.system.iam.runtime.retrieve().catch(() => undefined)
        : Promise.resolve(undefined),
    ])
      .then(([settings, iamRuntimeRecord]) => {
        if (!cancelled) {
          const loginEntry = readCloudRouterLoginEntry(iamRuntimeRecord);
          setRuntimeConfig({
            loginMethods: settings.loginMethods,
            registerMethods: settings.registerMethods,
            recoveryMethods: settings.recoveryMethods,
            oauthLoginEnabled: settings.oauthLoginEnabled,
            ...(settings.verificationPolicy ? { verificationPolicy: settings.verificationPolicy } : {}),
            ...(loginEntry ? { loginEntry } : {}),
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRuntimeConfig(undefined);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [iamRuntime]);

  return runtimeConfig;
}

/**
 * Extracts the server-resolved IAM login entry from `iam.runtime.retrieve`.
 *
 * Legacy IAM servers do not return the field; an absent/malformed value keeps
 * CloudRouter's historical local-login behaviour. The field is otherwise owned
 * by IAM and must not be re-derived from the CloudRouter auth switches.
 */
function readCloudRouterLoginEntry(
  value: unknown,
): NonNullable<SdkworkIamH5AuthRuntimeConfig['loginEntry']> | undefined {
  const wrap = isRecord(value) ? value : undefined;
  if (!wrap) {
    return undefined;
  }
  const unwrapped = isRecord(wrap.data) ? wrap.data : wrap;
  const auth = isRecord(unwrapped.auth) ? unwrapped.auth : unwrapped;
  const raw = auth.loginEntry;
  if (!isRecord(raw)) {
    return undefined;
  }
  const state = raw.state;
  if (state !== 'LOCAL' && state !== 'SSO' && state !== 'UNAVAILABLE') {
    return undefined;
  }
  const loginEntry: NonNullable<SdkworkIamH5AuthRuntimeConfig['loginEntry']> = { state };
  for (const key of [
    'policyRevision',
    'ssoAuthorityId',
    'ssoAuthorityRevision',
    'ssoLoginOrigin',
  ] as const) {
    const field = raw[key];
    if (typeof field === 'string') {
      loginEntry[key] = field;
    }
  }
  return loginEntry;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
