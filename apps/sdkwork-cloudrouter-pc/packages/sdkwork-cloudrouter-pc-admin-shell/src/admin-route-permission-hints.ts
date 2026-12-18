/**
 * Route permission hints for relay-focused admin navigation.
 * Codes reference IMF module catalogs (iam, cloudrouter) — consumers do not redefine catalogs.
 * IAM hints are owned by @sdkwork/cloudrouter-pc-admin-iam/contribution.
 */
import { IAM_ADMIN_PERMISSION_HINTS } from '@sdkwork/cloudrouter-pc-admin-iam/contribution';
import { RTC_ADMIN_PERMISSION_HINTS } from '@sdkwork/cloudrouter-pc-admin-rtc/contribution';
import { ACCOUNTS_ADMIN_PERMISSION_HINTS } from '@sdkwork/account-pc-admin-accounts/contribution';
import { TRADE_ADMIN_PERMISSION_HINTS } from '@sdkwork/order-pc-admin-trade/contribution';
import { PRODUCT_CENTER_ADMIN_PERMISSION_HINTS } from '@sdkwork/cloudrouter-pc-admin-product/contribution';
import { HARDWARE_ADMIN_PERMISSION_HINTS } from '@sdkwork/cloudrouter-pc-admin-hardware/contribution';
import { ENTERPRISE_ADMIN_PERMISSION_HINTS } from '@sdkwork/company-pc-admin-enterprise/contribution';

export type AdminRoutePermissionHint = {
  pathPrefix: string;
  requiredPermission: string;
};

export const ADMIN_ROUTE_PERMISSION_HINTS: readonly AdminRoutePermissionHint[] = [
  { pathPrefix: '/admin/dashboard', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/applications', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/data', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/upstream', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/pricing', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/settings', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/model', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/skill', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/mcp', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/plugin', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/memory', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/agent', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/collection', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/record', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/request-log', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/analytics', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/monitor', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/ratelimit', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/service-nodes', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/registry', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/cache', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/runtime-region', requiredPermission: 'cloudrouter.system.read' },
  { pathPrefix: '/admin/cors', requiredPermission: 'iam:system:admin' },
  { pathPrefix: '/admin/site', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/memberships', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/community', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/course', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/recharges', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/marketing', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/partner', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/payments', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/storage', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/domains', requiredPermission: 'cloudrouter.admin.access' },
  { pathPrefix: '/admin/documents', requiredPermission: 'cloudrouter.admin.access' },
  ...IAM_ADMIN_PERMISSION_HINTS,
  ...RTC_ADMIN_PERMISSION_HINTS,
  // Account Centre: every screen carries its own wallet/billing permission from
  // the owning package (read, operate, adjust, policy, admission, operations), so
  // granting the lookup never grants a write as a side effect.
  ...ACCOUNTS_ADMIN_PERMISSION_HINTS,
  ...PRODUCT_CENTER_ADMIN_PERMISSION_HINTS,
  ...TRADE_ADMIN_PERMISSION_HINTS,
  ...HARDWARE_ADMIN_PERMISSION_HINTS,
  ...ENTERPRISE_ADMIN_PERMISSION_HINTS,
  { pathPrefix: '/admin/relay', requiredPermission: 'cloudrouter.gateway.read' },
];

export function resolveAdminRoutePermissionHint(path: string): string | undefined {
  let matched: AdminRoutePermissionHint | undefined;
  for (const hint of ADMIN_ROUTE_PERMISSION_HINTS) {
    if (path === hint.pathPrefix || path.startsWith(`${hint.pathPrefix}/`)) {
      if (!matched || hint.pathPrefix.length > matched.pathPrefix.length) {
        matched = hint;
      }
    }
  }
  return matched?.requiredPermission;
}
