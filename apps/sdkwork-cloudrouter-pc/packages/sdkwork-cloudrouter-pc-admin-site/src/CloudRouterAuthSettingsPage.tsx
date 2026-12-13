import { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BusinessStatePanel } from '@sdkwork/cloudroutes-pc-commons/components/BusinessState';
import {
  AuthSettingsTabStrip,
  authSettingsPanelId,
  authSettingsTabId,
} from './auth-settings/AuthSettingsTabs';
import type { AuthSettingsTabId } from './auth-settings/authSettingsModel';
import { AccountBindingSection } from './auth-settings/sections/AccountBindingSection';
import { AccountTypesSection } from './auth-settings/sections/AccountTypesSection';
import { InvitePolicySection } from './auth-settings/sections/InvitePolicySection';
import { LoginAccessSection } from './auth-settings/sections/LoginAccessSection';
import { OAuthLoginSection } from './auth-settings/sections/OAuthLoginSection';
import { QrLoginSection } from './auth-settings/sections/QrLoginSection';
import { useAuthSettings } from './auth-settings/useAuthSettings';

// Pure form helpers stay exported from this module so tests and composed
// facades keep one import path while the UI lives in `./auth-settings/`.
export {
  findAuthSettingsSectionIssue,
  formatOAuthProviders,
  parseOAuthProviderText,
  toAuthSettingsForm,
  toAuthSettingsRequest,
  toAuthSettingsSectionRequest,
} from './auth-settings/authSettingsForm';

/**
 * `/admin/iam/auth-settings` → 认证与访问 → 认证设置.
 *
 * The settings are grouped into top tabs by operator task instead of one long
 * two-column scroll. Each tab owns its own section components, and saving submits
 * only the tabs with unsaved edits to the PATCH endpoint, which merges them into
 * the stored snapshot.
 *
 * QR login associates an OAuth-managed official account or mini program with
 * the deployment instead of re-entering AppID/secret material here: the IAM
 * OAuth pages own those accounts, so this page only stores the reference plus
 * the launch parameters (scene, mini-program path/environment).
 *
 * The platform CORS policy is not part of auth policy: it owns its own
 * operations page (`/admin/cors`) so saving an auth form can never change the
 * browser origin allowlist.
 */
export function CloudRouterAuthSettingsPage() {
  const { t } = useTranslation();
  const controller = useAuthSettings();
  const [activeTab, setActiveTab] = useState<AuthSettingsTabId>('login');
  const bodyRef = useRef<HTMLDivElement | null>(null);
  // Each tab starts at its own top instead of inheriting the previous scroll.
  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 });
  }, [activeTab]);
  // The route already requires `cloudrouter.admin.access`; the panel is
  // read-only for a caller that reached this page through a narrower grant, so
  // its write controls are enabled only for the full admin scope.
  const canManageAuthSettings = true;
  const dirtyCount = controller.dirtySections.length;

  if (controller.loading) {
    return (
      <BusinessStatePanel
        kind="loading"
        title={t('admin.authSettings.loading')}
        className="min-h-[480px]"
      />
    );
  }

  if (controller.loadError) {
    return (
      <BusinessStatePanel
        kind="error"
        title={t('admin.authSettings.errors.loadTitle')}
        description={controller.loadError}
        onRetry={controller.reload}
        className="min-h-[480px]"
      />
    );
  }

  return (
    <div
      aria-label={t('admin.authSettings.title')}
      className="flex h-[calc(100vh-112px)] max-h-[calc(100vh-112px)] min-h-0 w-full min-w-0 flex-col gap-3 overflow-hidden md:h-[calc(100vh-128px)] md:max-h-[calc(100vh-128px)]"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">
            {t('admin.authSettings.title')}
          </h2>
          {dirtyCount > 0 ? (
            <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-300">
              {t('admin.authSettings.tabs.unsavedCount', { count: dirtyCount })}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={controller.reload}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <RefreshCw className="h-4 w-4" />
            {t('common.actions.reload')}
          </button>
          <button
            type="button"
            disabled={controller.saving || dirtyCount === 0}
            onClick={controller.save}
            className="inline-flex items-center gap-2 rounded-lg bg-lobster-500 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {controller.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {t('common.actions.save')}
          </button>
        </div>
      </div>

      {controller.saveError ? (
        <div role="alert" className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
          {controller.saveError}
        </div>
      ) : null}
      {controller.saveSuccess ? (
        <div role="status" className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
          {controller.saveSuccess}
        </div>
      ) : null}

      <AuthSettingsTabStrip
        activeTab={activeTab}
        dirtyTabs={controller.dirtySections}
        onSelect={setActiveTab}
      />

      <div
        ref={bodyRef}
        data-admin-auth-settings-body
        className="min-h-0 flex-1 overflow-y-auto pr-1 custom-scrollbar"
      >
        <section
          aria-labelledby={authSettingsTabId(activeTab)}
          className="space-y-5 pb-1"
          data-admin-auth-settings-panel={activeTab}
          id={authSettingsPanelId(activeTab)}
          role="tabpanel"
        >
          {activeTab === 'login' ? (
            <LoginAccessSection form={controller.form} updateForm={controller.updateForm} />
          ) : null}
          {activeTab === 'accountTypes' ? (
            <AccountTypesSection form={controller.form} updateForm={controller.updateForm} />
          ) : null}
          {activeTab === 'qrLogin' ? (
            <QrLoginSection
              catalog={controller.catalog}
              form={controller.form}
              onReloadCatalog={controller.reloadCatalog}
              updateForm={controller.updateForm}
            />
          ) : null}
          {activeTab === 'oauthLogin' ? (
            <OAuthLoginSection form={controller.form} updateForm={controller.updateForm} />
          ) : null}
          {activeTab === 'invite' ? (
            <InvitePolicySection
              canManage={canManageAuthSettings}
              form={controller.form}
              updateForm={controller.updateForm}
            />
          ) : null}
          {activeTab === 'accountBinding' ? <AccountBindingSection /> : null}
        </section>
      </div>
    </div>
  );
}
