import { useMemo } from "react";

import {
  createSdkworkIamAccountBindingController,
  SdkworkIamAccountBindingSettings,
} from "@sdkwork/iam-pc-admin-account-binding";

import { getCloudRouterIamAdminService } from "../iamService";

/**
 * Account-association policy workspace for the authentication settings page.
 *
 * The policy itself is owned by SDKWork IAM (`iam.account_binding_policy`): it
 * decides whether an inbound OAuth identity may associate with an existing
 * account, which contact channel proves ownership, and how email/phone binding
 * behaves. Embedding the IAM capability package here keeps one implementation
 * of that contract instead of growing a second copy in the Cloud Router auth
 * settings store.
 */
export function CloudRouterIamAccountBindingSettings() {
  const controller = useMemo(
    () => createSdkworkIamAccountBindingController(getCloudRouterIamAdminService()),
    [],
  );
  return <SdkworkIamAccountBindingSettings controller={controller} />;
}
