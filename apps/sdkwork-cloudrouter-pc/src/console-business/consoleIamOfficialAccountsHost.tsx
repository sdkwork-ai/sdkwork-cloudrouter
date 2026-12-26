import { lazy, Suspense, type ReactNode } from 'react';

import { ensureCloudRouterConsoleIamI18n } from '../i18n/featureLoader.ts';

const OfficialAccountsRoute = lazy(async () => {
  await ensureCloudRouterConsoleIamI18n();
  const module = await import('./consoleIamOfficialAccountsHostContent.tsx');
  return { default: module.CloudRouterConsoleIamOfficialAccountsRoute };
});

/** `/console/iam/oauth/official-accounts` �� the caller's own official accounts. */
export function CloudRouterConsoleIamOfficialAccountsRoute(): ReactNode {
  return (
    <Suspense fallback={null}>
      <OfficialAccountsRoute />
    </Suspense>
  );
}
