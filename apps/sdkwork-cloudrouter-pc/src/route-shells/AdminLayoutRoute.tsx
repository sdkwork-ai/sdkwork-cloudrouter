import { lazy, Suspense, type ComponentProps } from 'react';

import { ensureCloudRouterAdminSdkRuntime } from '../admin/adminSdkRuntime.ts';
import { ensureCloudRouterI18nFeature } from '../i18n/featureLoader.ts';

type AdminLayoutProps = ComponentProps<
  typeof import('@sdkwork/cloudrouter-pc-admin-shell')['AdminLayout']
>;

const LazyAdminLayout = lazy(async () => {
  await Promise.all([
    import('../styles/feature.css'),
    ensureCloudRouterAdminSdkRuntime(),
    ensureCloudRouterI18nFeature('admin'),
  ]);
  const module = await import('@sdkwork/cloudrouter-pc-admin-shell');
  return { default: module.AdminLayout };
});

export function AdminLayout(props: AdminLayoutProps) {
  return (
    <Suspense fallback={null}>
      <LazyAdminLayout {...props} />
    </Suspense>
  );
}
