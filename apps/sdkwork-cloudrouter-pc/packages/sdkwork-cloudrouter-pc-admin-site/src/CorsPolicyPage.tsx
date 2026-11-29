import React from 'react';
import { useTranslation } from 'react-i18next';
import { CorsSettingsPanel } from './CorsSettingsPanel';

/**
 * `/admin/cors` — operations → CORS.
 *
 * The page owns the title/description chrome; the panel owns the layered
 * editor and the live effective-policy preview.
 */
export function CorsPolicyAdminPage() {
  const { t } = useTranslation();
  return (
    <div data-admin-page="cors-policy" className="space-y-5">
      <header>
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {t('admin.corsPolicy.pageTitle')}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
          {t('admin.corsPolicy.pageDescription')}
        </p>
      </header>
      <CorsSettingsPanel />
    </div>
  );
}
