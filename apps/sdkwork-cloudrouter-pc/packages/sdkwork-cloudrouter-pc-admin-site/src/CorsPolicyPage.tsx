import React from 'react';
import { useTranslation } from 'react-i18next';
import { CorsSettingsPanel } from './CorsSettingsPanel';

/**
 * `/admin/cors` — operations → CORS.
 *
 * The admin content viewport is a fixed-height, `overflow-hidden` flex column
 * (see `AdminLayout`), so a page must own its scroll area: the title stays put
 * and the editor below it scrolls. Without this wrapper the page grows past the
 * viewport and the lower sections (defaults/override/save) are unreachable.
 */
export function CorsPolicyAdminPage() {
  const { t } = useTranslation();
  return (
    <div
      data-admin-page="cors-policy"
      className="flex min-h-0 w-full min-w-0 flex-1 flex-col"
    >
      <header className="shrink-0">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {t('admin.corsPolicy.pageTitle')}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
          {t('admin.corsPolicy.pageDescription')}
        </p>
      </header>
      <div
        data-admin-cors-scroll
        className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1 custom-scrollbar"
      >
        <CorsSettingsPanel />
      </div>
    </div>
  );
}
