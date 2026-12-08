import { useEffect, useMemo, useState } from "react";

import {
  readPortalPermissionScope,
  subscribePortalSessionChange,
} from "@sdkwork/cloudroutes-pc-commons/runtime";
import { hasPermissionInScope } from "@sdkwork/iam-contracts";
import {
  createSdkworkIamAccountBindingController,
  SdkworkIamAccountBindingSettings,
} from "@sdkwork/iam-pc-admin-account-binding";

import { getCloudRouterIamAdminService } from "../iamService";

/**
 * Whether the signed-in operator may update the IAM account-binding policy.
 *
 * The embedded workspace renders its controls from this flag; the backend
 * still enforces `iam.account_binding_policy.update` as the authority, so a
 * missing permission shows a read-only view instead of a save that would 403.
 */
function useCanUpdateAccountBindingPolicy(): boolean {
  const [permissionScope, setPermissionScope] = useState(() => readPortalPermissionScope());
  useEffect(() => {
    const sync = () => setPermissionScope(readPortalPermissionScope());
    sync();
    return subscribePortalSessionChange(sync);
  }, []);
  return hasPermissionInScope(permissionScope, "iam.account_binding_policy.update");
}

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
  const canUpdate = useCanUpdateAccountBindingPolicy();
  const controller = useMemo(
    () => createSdkworkIamAccountBindingController(getCloudRouterIamAdminService()),
    [],
  );
  return (
    <SdkworkIamAccountBindingSettings
      canUpdate={canUpdate}
      controller={controller}
    />
  );
}
