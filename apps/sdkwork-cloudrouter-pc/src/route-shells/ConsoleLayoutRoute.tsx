import { lazy, Suspense, type ComponentProps } from 'react';

import { ensureCloudRouterDomainServiceProviders } from '../bootstrap/domainServiceProviders.ts';
import { ensureCloudRouterI18nFeature } from '../i18n/featureLoader.ts';

type ConsoleLayoutProps = ComponentProps<
  typeof import('@sdkwork/cloudrouter-pc-console-shell')['ConsoleLayout']
>;

const LazyConsoleLayout = lazy(async () => {
  await Promise.all([
    import('../styles/feature.css'),
    ensureCloudRouterDomainServiceProviders(),
    ensureCloudRouterI18nFeature('console'),
  ]);
  const module = await import('@sdkwork/cloudrouter-pc-console-shell');
  return { default: module.ConsoleLayout };
});

export function ConsoleLayout(props: ConsoleLayoutProps) {
  return (
    <Suspense fallback={null}>
      <LazyConsoleLayout {...props} />
    </Suspense>
  );
}
