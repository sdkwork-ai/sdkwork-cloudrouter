import { lazy, Suspense } from 'react';

import { ensureCloudRouterConsoleIamI18n } from '../i18n/featureLoader.ts';

const ConsoleIamOauthMenuPage = lazy(async () => {
  await ensureCloudRouterConsoleIamI18n();
  const module = await import('./consoleIamOauthMenuHostContent.tsx');
  return { default: module.CloudRouterConsoleIamOauthMenuRoute };
});

export function CloudRouterConsoleIamOauthMenuRoute() {
  return (
    <Suspense
      fallback={(
        <div className="flex min-h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Loading��
        </div>
      )}
    >
      <ConsoleIamOauthMenuPage />
    </Suspense>
  );
}
