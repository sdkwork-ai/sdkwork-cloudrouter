import { useMemo } from "react";

import {
  createSdkworkIamOauthAdminController,
  SdkworkIamOauthScanLoginSettingsPage,
} from "@sdkwork/iam-pc-admin-oauth";

import { getCloudRouterIamAdminService } from "../iamService";

/**
 * IAM-owned scan-login configuration embedded in Cloud Router's
 * `/admin/iam/auth-settings` page.
 *
 * The scan-login mode registry, official-account associations and mini-program
 * launch settings are owned by IAM (`iam_oauth_scan_login_config`), so the
 * Cloud Router page renders the same controller and editor instead of keeping
 * a second local copy of QR settings.
 */
export function CloudRouterIamScanLoginSettings() {
  const controller = useMemo(
    () => createSdkworkIamOauthAdminController(getCloudRouterIamAdminService()),
    [],
  );
  return <SdkworkIamOauthScanLoginSettingsPage controller={controller} />;
}
