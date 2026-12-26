import {
  loadCloudRouterI18nFeature,
  notifyCloudRouterI18nChange,
  type CloudRouterI18nFeature,
} from '@sdkwork/cloudrouter-pc-i18n/runtime';
import { loadAgentsWorkbenchI18nCatalogs } from '@sdkwork/cloudrouter-pc-playground/i18n';
import { loadCloudRouterIamAdminI18nCatalogs } from '@sdkwork/cloudrouter-pc-admin-iam/i18n-runtime';

/**
 * Loads the route-owned translation bundles together with the module catalogs
 * the provider receives as live bindings, then notifies the portal root to
 * rebuild the i18n provider with the new catalog identity.
 */
export async function ensureCloudRouterI18nFeature(feature: CloudRouterI18nFeature): Promise<void> {
  const tasks: Promise<void>[] = [loadCloudRouterI18nFeature(feature)];
  if (feature === 'admin') {
    tasks.push(loadCloudRouterIamAdminI18nCatalogs());
  } else if (feature === 'playground') {
    tasks.push(loadAgentsWorkbenchI18nCatalogs());
  }
  await Promise.all(tasks);
  notifyCloudRouterI18nChange();
}

/** Console agents pages resolve the shared Agents workbench module catalogs. */
export async function ensureCloudRouterAgentsWorkbenchI18n(): Promise<void> {
  await loadAgentsWorkbenchI18nCatalogs();
  notifyCloudRouterI18nChange();
}

/** Console IAM self-service pages resolve the IAM module catalogs. */
export async function ensureCloudRouterConsoleIamI18n(): Promise<void> {
  await Promise.all([
    loadCloudRouterIamAdminI18nCatalogs(),
    loadCloudRouterI18nFeature('console'),
  ]);
  notifyCloudRouterI18nChange();
}
