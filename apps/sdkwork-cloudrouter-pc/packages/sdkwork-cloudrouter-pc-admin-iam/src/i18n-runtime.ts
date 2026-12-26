type IamAdminI18nCatalogs =
  typeof import('./i18n/index.ts')['CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS'];

/**
 * The IAM admin catalogs are only needed by admin IAM pages and the console
 * official-account self-service routes. The provider receives a live binding
 * that starts empty and is populated when either route opens.
 */
export let CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS: IamAdminI18nCatalogs =
  [] as unknown as IamAdminI18nCatalogs;

let loaded = false;
let pending: Promise<void> | null = null;

export function loadCloudRouterIamAdminI18nCatalogs(): Promise<void> {
  if (loaded) {
    return Promise.resolve();
  }
  pending ??= import('./i18n/index.ts').then((module) => {
    CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS = module.CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS;
    loaded = true;
  }).finally(() => {
    pending = null;
  });
  return pending;
}
