import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type {
  AdminAuthSettingsUpdateRequest,
  AdminAuthWechatMiniProgram,
  AdminAuthWechatOfficialAccount,
  AdminAuthWechatSettings,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { useTranslation } from 'react-i18next';
import {
  buildPortalScanLoginUrl,
  getLoadErrorMessage,
  PORTAL_SCAN_LOGIN_SUFFIX,
  resolvePlatformPortalOrigin,
  type OauthQrResourceAccount,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { BusinessStatePanel } from '@sdkwork/cloudroutes-pc-commons/components/BusinessState';
import {
  fetchCloudRouterAuthSettings,
  loadCloudRouterAuthQrAccounts,
  updateCloudRouterAuthSettings,
} from './AuthSettingsService';
import { CloudRouterIamAccountBindingSettings } from '@sdkwork/cloudrouter-pc-admin-iam/account-binding-settings';

type LoginMethod = NonNullable<AdminAuthSettingsUpdateRequest['loginMethods']>[number];
type RegisterMethod = NonNullable<AdminAuthSettingsUpdateRequest['registerMethods']>[number];
type RecoveryMethod = NonNullable<AdminAuthSettingsUpdateRequest['recoveryMethods']>[number];
type LeftRailMode = NonNullable<AdminAuthSettingsUpdateRequest['leftRailMode']>;
type OAuthRegion = NonNullable<AdminAuthSettingsUpdateRequest['oauthRegion']>;
type QrLoginType = NonNullable<AdminAuthSettingsUpdateRequest['qrLoginType']>;
type WechatEnv = AdminAuthWechatMiniProgram['env'];

type WechatSettingsForm = {
  webLoginOrigin: string;
  officialAccount: AdminAuthWechatOfficialAccount | null;
  miniProgram: AdminAuthWechatMiniProgram | null;
};

type InviteCodePolicyForm = {
  registerRequired: boolean;
  loginRequired: boolean;
};

/** Personal / enterprise channel switches owned by the auth settings snapshot. */
export type AccountScopePolicyForm = {
  personalLoginEnabled: boolean;
  enterpriseLoginEnabled: boolean;
  personalRegistrationEnabled: boolean;
  enterpriseRegistrationEnabled: boolean;
};

type AuthSettingsForm = Required<Pick<
  AdminAuthSettingsUpdateRequest,
  'leftRailMode'
  | 'loginMethods'
  | 'oauthLoginEnabled'
  | 'oauthProviders'
  | 'qrLoginEnabled'
  | 'qrLoginType'
  | 'sessionTtlDays'
  | 'recoveryMethods'
  | 'registerMethods'
  | 'verificationPolicy'
>> & {
  accountScopePolicy: AccountScopePolicyForm;
  oauthRegion: OAuthRegion;
  inviteCodePolicy: InviteCodePolicyForm;
  /** Verifier-bounded maximum the login issuer may sign for this deployment. */
  sessionTtlDaysMax: number;
  wechat: WechatSettingsForm;
};

/** OAuth-managed accounts a QR channel can associate, grouped by channel. */
type QrAccountCatalogState = {
  status: 'loading' | 'ready' | 'error';
  officialAccounts: OauthQrResourceAccount[];
  miniPrograms: OauthQrResourceAccount[];
  error?: string;
};

/** Platform default login-credential lifetime, shared with the backend policy. */
const DEFAULT_SESSION_TTL_DAYS = 30;
const MIN_SESSION_TTL_DAYS = 1;
const MAX_SESSION_TTL_DAYS = 30;

/** Default mini-program landing page used until the operator picks another. */
const DEFAULT_MINI_PROGRAM_PATH = 'pages/login/index';

/** Where the operator maintains the OAuth accounts a QR channel associates. */
const OAUTH_OFFICIAL_ACCOUNTS_PATH = '/admin/iam/oauth/official-accounts';
const OAUTH_MINI_PROGRAMS_PATH = '/admin/iam/oauth/mini-programs';

const LOGIN_METHOD_OPTIONS: Array<{ labelKey: string, value: LoginMethod }> = [
  { labelKey: 'admin.authSettings.options.login.password', value: 'password' },
  { labelKey: 'admin.authSettings.options.login.emailCode', value: 'emailCode' },
  { labelKey: 'admin.authSettings.options.login.phoneCode', value: 'phoneCode' },
  { labelKey: 'admin.authSettings.options.login.sessionBridge', value: 'sessionBridge' },
];

const REGISTER_METHOD_OPTIONS: Array<{ labelKey: string, value: RegisterMethod }> = [
  { labelKey: 'admin.authSettings.options.contact.username', value: 'username' },
  { labelKey: 'admin.authSettings.options.contact.email', value: 'email' },
  { labelKey: 'admin.authSettings.options.contact.phone', value: 'phone' },
];

const RECOVERY_METHOD_OPTIONS: Array<{ labelKey: string, value: RecoveryMethod }> = [
  { labelKey: 'admin.authSettings.options.contact.email', value: 'email' },
  { labelKey: 'admin.authSettings.options.contact.phone', value: 'phone' },
];

const OAUTH_PROVIDER_OPTIONS = ['wechat', 'alipay', 'douyin', 'google', 'github'] as const;
const QR_LOGIN_TYPE_OPTIONS: Array<{ descriptionKey: string, labelKey: string, value: QrLoginType }> = [
  {
    descriptionKey: 'admin.authSettings.descriptions.qrLoginType.web',
    labelKey: 'admin.authSettings.options.qrLoginType.web',
    value: 'web',
  },
  {
    descriptionKey: 'admin.authSettings.descriptions.qrLoginType.official',
    labelKey: 'admin.authSettings.options.qrLoginType.official',
    value: 'official',
  },
  {
    descriptionKey: 'admin.authSettings.descriptions.qrLoginType.mini',
    labelKey: 'admin.authSettings.options.qrLoginType.mini',
    value: 'mini',
  },
];
const WECHAT_ENV_OPTIONS: Array<{ labelKey: string, value: WechatEnv }> = [
  { labelKey: 'admin.authSettings.options.wechatEnv.release', value: 'release' },
  { labelKey: 'admin.authSettings.options.wechatEnv.trial', value: 'trial' },
  { labelKey: 'admin.authSettings.options.wechatEnv.develop', value: 'develop' },
];

const DEFAULT_AUTH_SETTINGS_FORM: AuthSettingsForm = {
  // Defaults keep every existing deployment working unchanged: both login
  // channels stay open and personal registration stays available, while
  // enterprise self-service registration is opt-in.
  accountScopePolicy: {
    personalLoginEnabled: true,
    enterpriseLoginEnabled: true,
    personalRegistrationEnabled: true,
    enterpriseRegistrationEnabled: false,
  },
  leftRailMode: 'highlights-only',
  loginMethods: ['password'],
  oauthLoginEnabled: false,
  oauthProviders: [],
  oauthRegion: 'mainland',
  qrLoginEnabled: true,
  qrLoginType: 'web',
  sessionTtlDays: DEFAULT_SESSION_TTL_DAYS,
  sessionTtlDaysMax: DEFAULT_SESSION_TTL_DAYS,
  recoveryMethods: ['email', 'phone'],
  registerMethods: ['username', 'email', 'phone'],
  verificationPolicy: {
    emailCodeLoginEnabled: false,
    emailRegistrationVerificationRequired: false,
    phoneCodeLoginEnabled: false,
    phoneRegistrationVerificationRequired: false,
  },
  inviteCodePolicy: {
    registerRequired: false,
    loginRequired: false,
  },
  wechat: {
    webLoginOrigin: '',
    officialAccount: null,
    miniProgram: null,
  },
};

const EMPTY_QR_ACCOUNT_CATALOG: QrAccountCatalogState = {
  status: 'loading',
  officialAccounts: [],
  miniPrograms: [],
};

/**
 * `/admin/iam/auth-settings` → 认证与访问 → 认证设置.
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
/**
 * The invite program console is its own package, so the auth settings page keeps
 * only the two legacy switches it owns and loads the rest on demand.
 */
const LazyInviteProgramPanel = lazy(async () => {
  const module = await import('@sdkwork/cloudrouter-pc-admin-invite');
  return { default: module.CloudRouterInviteAdminPanel };
});

/** Shown while the invite console chunk loads. */
function InviteProgramPanelFallback() {
  const { t } = useTranslation();
  return (
    <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
      {t('admin.authSettings.invitePanel.loading')}
    </p>
  );
}

export function CloudRouterAuthSettingsPage() {
  const { t } = useTranslation();
  // The route already requires `cloudrouter.admin.access`; the panel is
  // read-only for a caller that reached this page through a narrower grant, so
  // its write controls are enabled only for the full admin scope.
  const canManageAuthSettings = true;
  const [form, setForm] = useState<AuthSettingsForm>(DEFAULT_AUTH_SETTINGS_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<QrAccountCatalogState>(EMPTY_QR_ACCOUNT_CATALOG);

  const loadSettings = useCallback(async (isActive: () => boolean = () => true) => {
    setLoading(true);
    setLoadError(null);
    try {
      const record = await fetchCloudRouterAuthSettings();
      if (isActive()) {
        setForm(toAuthSettingsForm(record));
      }
    } catch (error) {
      if (isActive()) {
        setLoadError(errorMessage(error, t('admin.authSettings.errors.loadFallback'), t));
      }
    } finally {
      if (isActive()) {
        setLoading(false);
      }
    }
  }, []);

  const loadCatalog = useCallback(async (isActive: () => boolean = () => true) => {
    setCatalog((current) => ({ ...current, status: 'loading', error: undefined }));
    try {
      const accounts = await loadCloudRouterAuthQrAccounts();
      if (isActive()) {
        setCatalog({
          status: 'ready',
          officialAccounts: [...accounts.officialAccounts],
          miniPrograms: [...accounts.miniPrograms],
        });
      }
    } catch (error) {
      if (isActive()) {
        setCatalog({
          status: 'error',
          officialAccounts: [],
          miniPrograms: [],
          error: errorMessage(error, t('admin.authSettings.errors.qrAccountsFallback'), t),
        });
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    void loadSettings(() => active);
    void loadCatalog(() => active);
    return () => {
      active = false;
    };
  }, [loadCatalog, loadSettings]);

  const reload = () => {
    void loadSettings();
    void loadCatalog();
  };

  const saveSettings = async () => {
    setSaveError(null);
    setSaveSuccess(null);
    if (!isSessionTtlDaysWithin(form.sessionTtlDays, form.sessionTtlDaysMax)) {
      setSaveError(
        t('admin.authSettings.errors.sessionTtlRange', { max: form.sessionTtlDaysMax }),
      );
      return;
    }
    if (!form.accountScopePolicy.personalLoginEnabled && !form.accountScopePolicy.enterpriseLoginEnabled) {
      setSaveError(t('admin.authSettings.errors.accountTypesLoginRequired'));
      return;
    }
    const channelIssueKey = qrChannelIssueKey(form);
    if (channelIssueKey) {
      setSaveError(t(channelIssueKey));
      return;
    }
    setSaving(true);
    try {
      const saved = await updateCloudRouterAuthSettings(toAuthSettingsRequest(form));
      setForm(toAuthSettingsForm(saved));
      setSaveSuccess(t('admin.authSettings.messages.saved'));
    } catch (error) {
      setSaveError(errorMessage(error, t('admin.authSettings.errors.saveFallback'), t));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <BusinessStatePanel
        kind="loading"
        title={t('admin.authSettings.loading')}
        className="min-h-[480px]"
      />
    );
  }

  if (loadError) {
    return (
      <BusinessStatePanel
        kind="error"
        title={t('admin.authSettings.errors.loadTitle')}
        description={loadError}
        onRetry={() => void loadSettings()}
        className="min-h-[480px]"
      />
    );
  }

  return (
    <div
      aria-label={t('admin.authSettings.title')}
      className="flex h-[calc(100vh-112px)] max-h-[calc(100vh-112px)] min-h-0 w-full min-w-0 flex-col gap-3 overflow-hidden md:h-[calc(100vh-128px)] md:max-h-[calc(100vh-128px)]"
    >
      <div className="flex shrink-0 justify-end gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
          <button
            type="button"
            onClick={reload}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <RefreshCw className="h-4 w-4" />
            {t('common.actions.reload')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveSettings()}
            className="inline-flex items-center gap-2 rounded-lg bg-lobster-500 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {t('common.actions.save')}
          </button>
      </div>

      {saveError ? (
        <div role="alert" className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
          {saveError}
        </div>
      ) : null}
      {saveSuccess ? (
        <div role="status" className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
          {saveSuccess}
        </div>
      ) : null}

      <div
        data-admin-auth-settings-body
        className="min-h-0 flex-1 overflow-y-auto pr-1 custom-scrollbar xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(380px,0.78fr)] xl:gap-5 xl:overflow-hidden xl:pr-0"
      >
        <div
          data-admin-auth-settings-main
          className="space-y-5 xl:min-h-0 xl:overflow-y-auto xl:pr-1 custom-scrollbar"
        >
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />} title={t('admin.authSettings.sections.accountBinding')} />
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {t('admin.authSettings.descriptions.accountBinding')}
            </p>
            <div className="mt-4">
              <CloudRouterIamAccountBindingSettings />
            </div>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader icon={<Settings2 className="h-5 w-5 text-lobster-500" />} title={t('admin.authSettings.sections.runtime')} />
            <div className="mt-5 space-y-6">
              <SegmentedControl
                label={t('admin.authSettings.fields.leftRail')}
                value={form.leftRailMode}
                options={[
                  { label: t('admin.authSettings.options.leftRail.auto'), value: 'auto' },
                  { label: t('admin.authSettings.options.leftRail.highlights'), value: 'highlights-only' },
                  { label: t('admin.authSettings.options.leftRail.qrOnly'), value: 'qr-only' },
                ]}
                onChange={(leftRailMode) => setForm((current) => ({
                  ...current,
                  leftRailMode,
                  qrLoginEnabled: leftRailMode === 'qr-only' ? true : current.qrLoginEnabled,
                }))}
              />
              <CheckboxGroup
                label={t('admin.authSettings.fields.loginMethods')}
                hint={t('admin.authSettings.hints.loginMethods')}
                options={LOGIN_METHOD_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))}
                values={form.loginMethods}
                onChange={(loginMethods) => setForm((current) => withLoginMethods(current, loginMethods))}
              />
              <NumberField
                label={t('admin.authSettings.fields.sessionTtlDays')}
                hint={t('admin.authSettings.hints.sessionTtlDays', { max: form.sessionTtlDaysMax })}
                min={MIN_SESSION_TTL_DAYS}
                max={form.sessionTtlDaysMax}
                value={form.sessionTtlDays}
                onChange={(sessionTtlDays) => setForm((current) => ({ ...current, sessionTtlDays }))}
              />
              <CheckboxGroup
                label={t('admin.authSettings.fields.registrationMethods')}
                hint={t('admin.authSettings.hints.registrationMethods')}
                options={REGISTER_METHOD_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))}
                values={form.registerMethods}
                onChange={(registerMethods) => setForm((current) => ({
                  ...current,
                  registerMethods,
                }))}
              />
              <CheckboxGroup
                label={t('admin.authSettings.fields.recoveryMethods')}
                hint={t('admin.authSettings.hints.recoveryMethods')}
                options={RECOVERY_METHOD_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))}
                values={form.recoveryMethods}
                onChange={(recoveryMethods) => setForm((current) => ({
                  ...current,
                  recoveryMethods,
                }))}
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader
              icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />}
              title={t('admin.authSettings.sections.accountTypes')}
            />
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {t('admin.authSettings.descriptions.accountTypes')}
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ToggleRow
                label={t('admin.authSettings.fields.personalLogin')}
                checked={form.accountScopePolicy.personalLoginEnabled}
                onChange={() => setForm((current) => ({
                  ...current,
                  accountScopePolicy: {
                    ...current.accountScopePolicy,
                    personalLoginEnabled: !current.accountScopePolicy.personalLoginEnabled,
                  },
                }))}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.enterpriseLogin')}
                checked={form.accountScopePolicy.enterpriseLoginEnabled}
                onChange={() => setForm((current) => ({
                  ...current,
                  accountScopePolicy: {
                    ...current.accountScopePolicy,
                    enterpriseLoginEnabled: !current.accountScopePolicy.enterpriseLoginEnabled,
                  },
                }))}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.personalRegistration')}
                checked={form.accountScopePolicy.personalRegistrationEnabled}
                onChange={() => setForm((current) => ({
                  ...current,
                  accountScopePolicy: {
                    ...current.accountScopePolicy,
                    personalRegistrationEnabled: !current.accountScopePolicy.personalRegistrationEnabled,
                  },
                }))}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.enterpriseRegistration')}
                checked={form.accountScopePolicy.enterpriseRegistrationEnabled}
                onChange={() => setForm((current) => ({
                  ...current,
                  accountScopePolicy: {
                    ...current.accountScopePolicy,
                    enterpriseRegistrationEnabled: !current.accountScopePolicy.enterpriseRegistrationEnabled,
                  },
                }))}
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />} title={t('admin.authSettings.sections.verificationPolicy')} />
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ToggleRow
                label={t('admin.authSettings.fields.emailCodeLogin')}
                checked={form.verificationPolicy.emailCodeLoginEnabled}
                onChange={() => updateVerificationPolicy('emailCodeLoginEnabled', !form.verificationPolicy.emailCodeLoginEnabled, setForm)}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.phoneCodeLogin')}
                checked={form.verificationPolicy.phoneCodeLoginEnabled}
                onChange={() => updateVerificationPolicy('phoneCodeLoginEnabled', !form.verificationPolicy.phoneCodeLoginEnabled, setForm)}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.emailRegistrationVerification')}
                checked={form.verificationPolicy.emailRegistrationVerificationRequired}
                onChange={() => updateVerificationPolicy(
                  'emailRegistrationVerificationRequired',
                  !form.verificationPolicy.emailRegistrationVerificationRequired,
                  setForm,
                )}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.phoneRegistrationVerification')}
                checked={form.verificationPolicy.phoneRegistrationVerificationRequired}
                onChange={() => updateVerificationPolicy(
                  'phoneRegistrationVerificationRequired',
                  !form.verificationPolicy.phoneRegistrationVerificationRequired,
                  setForm,
                )}
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />} title={t('admin.authSettings.sections.inviteCodePolicy')} />
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {t('admin.authSettings.descriptions.inviteCodePolicy')}
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ToggleRow
                label={t('admin.authSettings.fields.inviteCodeRegisterRequired')}
                checked={form.inviteCodePolicy.registerRequired}
                onChange={() => setForm((current) => ({
                  ...current,
                  inviteCodePolicy: {
                    ...current.inviteCodePolicy,
                    registerRequired: !current.inviteCodePolicy.registerRequired,
                  },
                }))}
              />
              <ToggleRow
                label={t('admin.authSettings.fields.inviteCodeLoginRequired')}
                checked={form.inviteCodePolicy.loginRequired}
                onChange={() => setForm((current) => ({
                  ...current,
                  inviteCodePolicy: {
                    ...current.inviteCodePolicy,
                    loginRequired: !current.inviteCodePolicy.loginRequired,
                  },
                }))}
              />
            </div>
          </section>

          {/*
            The full invite program console: policy, issued codes, incentive
            rules, and the reward ledger. The two switches above are the legacy
            projection Cloud Router itself reads; they and this console write the
            same IAM policy row, so an operator sees one authority, not two.
          */}
          <section
            data-admin-auth-settings-invite
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]"
          >
            <Suspense fallback={<InviteProgramPanelFallback />}>
              <LazyInviteProgramPanel canManage={canManageAuthSettings} />
            </Suspense>
          </section>
        </div>

        <div
          data-admin-auth-settings-right
          className="mt-5 space-y-5 xl:mt-0 xl:min-h-0 xl:overflow-y-auto xl:pr-1 custom-scrollbar"
        >
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader icon={<QrCode className="h-5 w-5 text-lobster-500" />} title={t('admin.authSettings.sections.qrLogin')} />
            <div className="mt-5 space-y-5">
              <ToggleRow
                label={t('admin.authSettings.fields.qrLogin')}
                checked={form.qrLoginEnabled}
                onChange={() => setForm((current) => ({
                  ...current,
                  leftRailMode: current.qrLoginEnabled && current.leftRailMode === 'qr-only'
                    ? 'highlights-only'
                    : current.leftRailMode,
                  qrLoginEnabled: !current.qrLoginEnabled,
                }))}
              />
              <fieldset className="space-y-5 disabled:opacity-60" disabled={!form.qrLoginEnabled}>
                <QrChannelSelector
                  value={form.qrLoginType}
                  onChange={(qrLoginType) => setForm((current) => ({ ...current, qrLoginType }))}
                />
                {form.qrLoginType === 'web' ? (
                  <WebLoginOriginField
                    value={form.wechat.webLoginOrigin}
                    onChange={(webLoginOrigin) => setForm((current) => ({
                      ...current,
                      wechat: { ...current.wechat, webLoginOrigin },
                    }))}
                  />
                ) : null}
                {form.qrLoginType === 'official' ? (
                  <OfficialAccountAssociation
                    accounts={catalog.officialAccounts}
                    association={form.wechat.officialAccount}
                    catalogError={catalog.error}
                    catalogStatus={catalog.status}
                    onChange={(officialAccount) => setForm((current) => ({
                      ...current,
                      wechat: { ...current.wechat, officialAccount },
                    }))}
                    onReloadCatalog={() => void loadCatalog()}
                  />
                ) : null}
                {form.qrLoginType === 'mini' ? (
                  <MiniProgramAssociation
                    accounts={catalog.miniPrograms}
                    association={form.wechat.miniProgram}
                    catalogError={catalog.error}
                    catalogStatus={catalog.status}
                    onChange={(miniProgram) => setForm((current) => ({
                      ...current,
                      wechat: { ...current.wechat, miniProgram },
                    }))}
                    onReloadCatalog={() => void loadCatalog()}
                  />
                ) : null}
              </fieldset>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
            <SectionHeader icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />} title={t('admin.authSettings.sections.oauthLogin')} />
            <div className="mt-5 space-y-5">
              <ToggleRow
                label={t('admin.authSettings.fields.oauthLogin')}
                checked={form.oauthLoginEnabled}
                onChange={() => setForm((current) => ({ ...current, oauthLoginEnabled: !current.oauthLoginEnabled }))}
              />
              <SegmentedControl
                label={t('admin.authSettings.fields.oauthRegion')}
                value={form.oauthRegion}
                options={[
                  { label: t('admin.authSettings.options.oauthRegion.mainland'), value: 'mainland' },
                  { label: t('admin.authSettings.options.oauthRegion.overseas'), value: 'overseas' },
                ]}
                onChange={(oauthRegion) => setForm((current) => ({ ...current, oauthRegion }))}
              />
              <OAuthProviderEditor
                label={t('admin.authSettings.fields.oauthProviderCodes')}
                values={form.oauthProviders}
                onChange={(oauthProviders) => setForm((current) => ({ ...current, oauthProviders }))}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: React.ReactNode, title: string }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
    </div>
  );
}

function ToggleRow({ checked, label, onChange }: { checked: boolean, label: string, onChange: () => void }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 dark:border-white/10">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-lobster-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#1a1a1a] ${checked ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}
      >
        <span className="sr-only">{label}</span>
        <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

function SegmentedControl<T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string,
  onChange: (value: T) => void,
  options: Array<{ label: string, value: T }>,
  value: T,
}) {
  return (
    <div>
      <div className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">{label}</div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${value === option.value
              ? 'border-lobster-500 bg-lobster-50 text-lobster-700 dark:border-lobster-400/70 dark:bg-lobster-500/10 dark:text-lobster-300'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function CheckboxGroup<T extends string>({
  hint,
  label,
  onChange,
  options,
  values,
}: {
  hint?: string,
  label: string,
  onChange: (values: T[]) => void,
  options: Array<{ label: string, value: T }>,
  values: readonly T[],
}) {
  const selected = new Set(values);
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">{label}</legend>
      {hint ? (
        <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
          >
            <input
              type="checkbox"
              checked={selected.has(option.value)}
              onChange={() => {
                const next = selected.has(option.value)
                  ? values.filter((item) => item !== option.value)
                  : [...values, option.value];
                onChange(next);
              }}
              className="h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function OAuthProviderEditor({
  label,
  onChange,
  values,
}: {
  label: string,
  onChange: (values: string[]) => void,
  values: readonly string[],
}) {
  const { t } = useTranslation();
  const selected = new Set(values);
  return (
    <div>
      <label htmlFor="oauth-provider-codes" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <textarea
        id="oauth-provider-codes"
        value={formatOAuthProviders(values)}
        onChange={(event) => onChange(parseOAuthProviderText(event.target.value))}
        rows={3}
        placeholder={t('admin.authSettings.placeholders.oauthProviderCodes')}
        className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:placeholder:text-slate-500"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {OAUTH_PROVIDER_OPTIONS.map((value) => {
          const active = selected.has(value);
          return (
            <button
              key={value}
              type="button"
              onClick={() => {
                const next = active ? values.filter((item) => item !== value) : [...values, value];
                onChange(normalizeOAuthProviders(next));
              }}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${active
                ? 'border-lobster-500 bg-lobster-50 text-lobster-700 dark:border-lobster-400/70 dark:bg-lobster-500/10 dark:text-lobster-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
            >
              {providerLabel(value)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * QR channel cards.
 *
 * The channel decides which association powers scan login, so it is presented
 * as a radio group of described choices instead of a bare segmented control:
 * an operator picking the official-account channel must understand that it
 * uses an account they already configured under OAuth.
 */
function QrChannelSelector({
  onChange,
  value,
}: {
  onChange: (value: QrLoginType) => void;
  value: QrLoginType;
}) {
  const { t } = useTranslation();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">
        {t('admin.authSettings.fields.qrLoginType')}
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup">
        {QR_LOGIN_TYPE_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`flex h-full flex-col items-start gap-2 rounded-lg border px-3 py-3 text-left transition-colors ${selected
                ? 'border-lobster-500 bg-lobster-50 dark:border-lobster-400/70 dark:bg-lobster-500/10'
                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10'
              }`}
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-full ${selected
                ? 'bg-lobster-500 text-white'
                : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300'
              }`}>
                {qrChannelIcon(option.value)}
              </span>
              <span className={`text-sm font-medium ${selected
                ? 'text-lobster-700 dark:text-lobster-300'
                : 'text-slate-700 dark:text-slate-200'
              }`}>
                {t(option.labelKey)}
              </span>
              <span className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                {t(option.descriptionKey)}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function qrChannelIcon(value: QrLoginType): React.ReactNode {
  if (value === 'official') {
    return <MessageCircle className="h-4 w-4" />;
  }
  if (value === 'mini') {
    return <Smartphone className="h-4 w-4" />;
  }
  return <Globe className="h-4 w-4" />;
}

/**
 * URL-channel configuration: the operator chooses the deployment origin only.
 *
 * The login path and its `session_key`/`purpose`/`scan_source` query belong to
 * the auth service, so the full QR URL is composed by the system and shown
 * read-only with a copy action. An empty origin means "use the site that serves
 * the console", which is how a single-domain deployment needs no input at all.
 */
function WebLoginOriginField({
  onChange,
  value,
}: {
  onChange: (value: string) => void;
  value: string;
}) {
  const { t } = useTranslation();
  const parsed = splitOrigin(value);
  const [protocol, setProtocol] = useState<WebLoginProtocol>(parsed.protocol);
  const [host, setHost] = useState(parsed.host);
  const [copied, setCopied] = useState(false);

  // The stored origin is the source of truth after a reload or save; only reset
  // the local editor when it no longer matches what the editor produced.
  useEffect(() => {
    const composed = host.trim() ? composeOrigin(protocol, host.trim()) : '';
    if (composed === value) {
      return;
    }
    const next = splitOrigin(value);
    setProtocol(next.protocol);
    setHost(next.host);
  }, [host, protocol, value]);

  const defaultOrigin = defaultWebLoginOrigin();
  const defaultHost = defaultOrigin.replace(/^https?:\/\//u, '');
  const effectiveOrigin = value.trim() || defaultOrigin;
  const scanLoginUrl = buildPortalScanLoginUrl(effectiveOrigin);
  const suffixBadge = PORTAL_SCAN_LOGIN_SUFFIX.replace('...', '…');

  const changeProtocol = (next: WebLoginProtocol) => {
    setProtocol(next);
    if (host.trim()) {
      onChange(composeOrigin(next, host.trim()));
    }
  };

  const changeHost = (next: string) => {
    setHost(next);
    onChange(next.trim() ? composeOrigin(protocol, next.trim()) : '');
  };

  const copyScanLoginUrl = () => {
    void navigator.clipboard?.writeText(scanLoginUrl)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => undefined);
  };

  return (
    <div>
      <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        {t('admin.authSettings.fields.qrWebLoginOrigin')}
      </div>
      <div className="flex items-stretch overflow-hidden rounded-md border border-slate-200 focus-within:border-lobster-500 dark:border-white/10">
        <select
          aria-label={t('admin.authSettings.fields.qrWebLoginProtocol')}
          value={protocol}
          onChange={(event) => changeProtocol(readWebLoginProtocol(event.target.value))}
          className="shrink-0 border-r border-slate-200 bg-slate-50 px-2 text-xs text-slate-600 outline-none dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
        >
          <option value="https">https</option>
          <option value="http">http</option>
        </select>
        <span className="flex items-center pl-1.5 text-sm text-slate-400">://</span>
        <input
          id="qr-web-login-host"
          aria-label={t('admin.authSettings.fields.qrWebLoginDomain')}
          type="text"
          inputMode="url"
          value={host}
          placeholder={defaultHost || t('admin.authSettings.placeholders.qrWebLoginDomain')}
          onChange={(event) => changeHost(event.target.value)}
          className="min-w-0 flex-1 bg-white px-1.5 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400 dark:bg-white/5 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <span className="hidden shrink-0 items-center border-l border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-400 sm:flex dark:border-white/10 dark:bg-white/5 dark:text-slate-500">
          {suffixBadge}
        </span>
      </div>
      <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
        {t('admin.authSettings.hints.qrWebLoginOrigin')}
      </p>
      <div className="mt-2 space-y-1">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {t('admin.authSettings.fields.qrWebLoginPreview')}
        </p>
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
          <code className="min-w-0 flex-1 break-all text-xs text-slate-700 dark:text-slate-200">
            {scanLoginUrl}
          </code>
          <button
            type="button"
            onClick={copyScanLoginUrl}
            className="shrink-0 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            {copied
              ? t('admin.authSettings.messages.copied')
              : t('admin.authSettings.actions.copyUrl')}
          </button>
        </div>
        {value.trim() || !defaultOrigin ? null : (
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {t('admin.authSettings.hints.qrWebLoginDefaultOrigin', { origin: defaultOrigin })}
          </p>
        )}
      </div>
    </div>
  );
}

type WebLoginProtocol = 'https' | 'http';

function readWebLoginProtocol(value: string): WebLoginProtocol {
  return value === 'http' ? 'http' : 'https';
}

function splitOrigin(value: string): { protocol: WebLoginProtocol; host: string } {
  const trimmed = value.trim();
  if (trimmed.startsWith('http://')) {
    return { protocol: 'http', host: trimmed.slice('http://'.length).replace(/\/+$/u, '') };
  }
  if (trimmed.startsWith('https://')) {
    return { protocol: 'https', host: trimmed.slice('https://'.length).replace(/\/+$/u, '') };
  }
  return { protocol: 'https', host: trimmed };
}

function composeOrigin(protocol: WebLoginProtocol, host: string): string {
  return `${protocol}://${host}`;
}

/**
 * The platform portal origin the QR defaults to.
 *
 * The console host is not the login host, so the default is derived
 * (`router-admin.birdcoder.com` → `platform.birdcoder.com`) instead of copying
 * the browsing origin. Local development keeps its own origin.
 */
function defaultWebLoginOrigin(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  return resolvePlatformPortalOrigin(window.location.origin);
}

type QrAccountCatalogProps = {
  accounts: readonly OauthQrResourceAccount[];
  catalogError?: string;
  catalogStatus: QrAccountCatalogState['status'];
  onReloadCatalog: () => void;
};

function OfficialAccountAssociation({
  accounts,
  association,
  catalogError,
  catalogStatus,
  onChange,
  onReloadCatalog,
}: QrAccountCatalogProps & {
  association: AdminAuthWechatOfficialAccount | null;
  onChange: (association: AdminAuthWechatOfficialAccount | null) => void;
}) {
  const { t } = useTranslation();
  const linked = association;
  const linkedAccount = linked ? accounts.find((account) => account.id === linked.accountId) : undefined;
  return (
    <div className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-white/10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
            <MessageCircle className="h-4 w-4 text-slate-400" />
            {t('admin.authSettings.fields.wechatOfficial')}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('admin.authSettings.hints.officialAssociation')}
          </p>
        </div>
        <a
          href={OAUTH_OFFICIAL_ACCOUNTS_PATH}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-lobster-600 hover:text-lobster-700 dark:text-lobster-300 dark:hover:text-lobster-200"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {t('admin.authSettings.actions.manageOfficial')}
        </a>
      </div>

      <QrAccountCatalogNotice
        catalogError={catalogError}
        catalogStatus={catalogStatus}
        emptyHint={t('admin.authSettings.qrAccounts.empty.official')}
        isEmpty={accounts.length === 0}
        manageHref={OAUTH_OFFICIAL_ACCOUNTS_PATH}
        manageLabel={t('admin.authSettings.actions.manageOfficial')}
        onReloadCatalog={onReloadCatalog}
      />

      {linked ? (
        <QrAccountSummary
          account={linkedAccount}
          appId={linked.appId}
          displayName={linked.displayName}
          kindLabel={t('admin.authSettings.options.qrLoginType.official')}
          metadata={linked.originalId ? `${t('admin.authSettings.fields.wechatOriginalId')} ${linked.originalId}` : undefined}
        />
      ) : null}

      {catalogStatus === 'ready' && accounts.length > 0 ? (
        <QrAccountSelect
          accounts={accounts}
          association={linked}
          itemLabelKey="admin.authSettings.placeholders.officialAccountSelect"
          id="qr-official-account"
          label={t('admin.authSettings.fields.qrAccountSelect')}
          onChange={(accountId) => {
            if (!accountId) {
              onChange(null);
              return;
            }
            const account = accounts.find((item) => item.id === accountId);
            if (!account) {
              return;
            }
            onChange({
              accountId: account.id,
              displayName: account.displayName,
              appId: account.appId,
              ...(account.originalId ? { originalId: account.originalId } : {}),
              ...(linked?.scene ? { scene: linked.scene } : {}),
            });
          }}
        />
      ) : null}

      {linked ? (
        <div>
          <label htmlFor="qr-official-scene" className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('admin.authSettings.fields.wechatScene')}
          </label>
          <input
            id="qr-official-scene"
            type="text"
            value={linked.scene ?? ''}
            placeholder={t('admin.authSettings.placeholders.wechatScene')}
            onChange={(event) => onChange({ ...linked, scene: event.target.value })}
            className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
            {t('admin.authSettings.hints.wechatScene')}
          </p>
        </div>
      ) : null}

      {!linked && catalogStatus === 'ready' && accounts.length > 0 ? (
        <p className="text-xs text-amber-600 dark:text-amber-300">
          {t('admin.authSettings.hints.associationRequired')}
        </p>
      ) : null}
    </div>
  );
}

function MiniProgramAssociation({
  accounts,
  association,
  catalogError,
  catalogStatus,
  onChange,
  onReloadCatalog,
}: QrAccountCatalogProps & {
  association: AdminAuthWechatMiniProgram | null;
  onChange: (association: AdminAuthWechatMiniProgram | null) => void;
}) {
  const { t } = useTranslation();
  const linked = association as AdminAuthWechatMiniProgram | null;
  const linkedAccount = linked ? accounts.find((account) => account.id === linked.accountId) : undefined;
  return (
    <div className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-white/10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
            <Smartphone className="h-4 w-4 text-slate-400" />
            {t('admin.authSettings.fields.wechatMini')}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('admin.authSettings.hints.miniAssociation')}
          </p>
        </div>
        <a
          href={OAUTH_MINI_PROGRAMS_PATH}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-lobster-600 hover:text-lobster-700 dark:text-lobster-300 dark:hover:text-lobster-200"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {t('admin.authSettings.actions.manageMini')}
        </a>
      </div>

      <QrAccountCatalogNotice
        catalogError={catalogError}
        catalogStatus={catalogStatus}
        emptyHint={t('admin.authSettings.qrAccounts.empty.mini')}
        isEmpty={accounts.length === 0}
        manageHref={OAUTH_MINI_PROGRAMS_PATH}
        manageLabel={t('admin.authSettings.actions.manageMini')}
        onReloadCatalog={onReloadCatalog}
      />

      {linked ? (
        <QrAccountSummary
          account={linkedAccount}
          appId={linked.appId}
          displayName={linked.displayName}
          kindLabel={t('admin.authSettings.options.qrLoginType.mini')}
        />
      ) : null}

      {catalogStatus === 'ready' && accounts.length > 0 ? (
        <QrAccountSelect
          accounts={accounts}
          association={linked}
          itemLabelKey="admin.authSettings.placeholders.miniProgramSelect"
          id="qr-mini-program"
          label={t('admin.authSettings.fields.qrAccountSelect')}
          onChange={(accountId) => {
            if (!accountId) {
              onChange(null);
              return;
            }
            const account = accounts.find((item) => item.id === accountId);
            if (!account) {
              return;
            }
            onChange({
              accountId: account.id,
              displayName: account.displayName,
              appId: account.appId,
              path: linked?.path || DEFAULT_MINI_PROGRAM_PATH,
              env: linked?.env ?? 'release',
            });
          }}
        />
      ) : null}

      {linked ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)]">
          <div>
            <label htmlFor="qr-mini-path" className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('admin.authSettings.fields.wechatPath')}
            </label>
            <input
              id="qr-mini-path"
              type="text"
              value={linked.path}
              placeholder={DEFAULT_MINI_PROGRAM_PATH}
              onChange={(event) => onChange({ ...linked, path: event.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <div>
            <label htmlFor="qr-mini-env" className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('admin.authSettings.fields.wechatEnv')}
            </label>
            <select
              id="qr-mini-env"
              value={linked.env}
              onChange={(event) => onChange({ ...linked, env: readWechatEnv(event.target.value) })}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
            >
              {WECHAT_ENV_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{t(option.labelKey)}</option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500 sm:col-span-2">
            {t('admin.authSettings.hints.miniLaunch')}
          </p>
        </div>
      ) : null}

      {!linked && catalogStatus === 'ready' && accounts.length > 0 ? (
        <p className="text-xs text-amber-600 dark:text-amber-300">
          {t('admin.authSettings.hints.associationRequired')}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Account picker shared by both WeChat channels.
 *
 * The selected id can be absent from the catalog (an account deleted or moved
 * out of scope after it was associated). It stays selectable and is labelled as
 * unavailable, so the operator can see the broken link and replace it instead of
 * silently saving a dangling reference.
 */
function QrAccountSelect({
  accounts,
  association,
  id,
  itemLabelKey,
  label,
  onChange,
}: {
  accounts: readonly OauthQrResourceAccount[];
  association: { accountId: string } | null;
  id: string;
  itemLabelKey: string;
  label: string;
  onChange: (accountId: string) => void;
}) {
  const { t } = useTranslation();
  const linkedId = association?.accountId ?? '';
  const missing = Boolean(linkedId) && !accounts.some((account) => account.id === linkedId);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </label>
      <select
        id={id}
        value={linkedId}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
      >
        <option value="">
          {t(itemLabelKey)}
        </option>
        {accounts.map((account) => (
          <option key={account.id} value={account.id} disabled={!account.enabled}>
            {account.displayName}
            {account.appId ? ` · ${account.appId}` : ''}
            {!account.enabled
              ? ` (${t('admin.authSettings.qrAccounts.status.disabled')})`
              : account.verificationStatus && account.verificationStatus !== 'verified'
                ? ` (${t('admin.authSettings.qrAccounts.status.unverified')})`
                : ''}
          </option>
        ))}
        {missing ? (
          <option value={linkedId} disabled>
            {t('admin.authSettings.qrAccounts.missingOption', { name: linkedId })}
          </option>
        ) : null}
      </select>
    </div>
  );
}

/** Account facts card: identity, live status, and any broken-link warning. */
function QrAccountSummary({
  account,
  appId,
  displayName,
  kindLabel,
  metadata,
}: {
  account?: OauthQrResourceAccount;
  appId: string;
  displayName: string;
  kindLabel: string;
  metadata?: string;
}) {
  const { t } = useTranslation();
  const missing = account === undefined;
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{displayName}</span>
        <StatusPill tone="neutral">{kindLabel}</StatusPill>
        {missing ? (
          <StatusPill tone="danger">{t('admin.authSettings.qrAccounts.status.missing')}</StatusPill>
        ) : (
          <>
            <StatusPill tone={account.enabled ? 'success' : 'warning'}>
              {account.enabled
                ? t('admin.authSettings.qrAccounts.status.enabled')
                : t('admin.authSettings.qrAccounts.status.disabled')}
            </StatusPill>
            {account.verificationStatus ? (
              <StatusPill tone={account.verificationStatus === 'verified' ? 'success' : 'neutral'}>
                {account.verificationStatus === 'verified'
                  ? t('admin.authSettings.qrAccounts.status.verified')
                  : t('admin.authSettings.qrAccounts.status.unverified')}
              </StatusPill>
            ) : null}
            {account.webhookVerifyStatus ? (
              <StatusPill tone={account.webhookVerifyStatus === 'verified' ? 'success' : 'neutral'}>
                {account.webhookVerifyStatus === 'verified'
                  ? t('admin.authSettings.qrAccounts.status.webhookReady')
                  : t('admin.authSettings.qrAccounts.status.webhookMissing')}
              </StatusPill>
            ) : null}
          </>
        )}
      </div>
      <dl className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-2">
        <div className="flex gap-1 break-all">
          <dt className="shrink-0">{t('admin.authSettings.fields.wechatAppId')}</dt>
          <dd className="font-mono">{appId || '—'}</dd>
        </div>
        {metadata ? (
          <div className="flex gap-1 break-all sm:justify-end">
            <dd className="font-mono">{metadata}</dd>
          </div>
        ) : null}
      </dl>
      {missing ? (
        <p className="mt-2 text-xs text-red-600 dark:text-red-300">
          {t('admin.authSettings.qrAccounts.warnings.missing')}
        </p>
      ) : null}
      {!missing && account && !account.enabled ? (
        <p className="mt-2 text-xs text-amber-600 dark:text-amber-300">
          {t('admin.authSettings.qrAccounts.warnings.disabled')}
        </p>
      ) : null}
    </div>
  );
}

/** Catalog loading/error/empty notice shared by both WeChat channels. */
function QrAccountCatalogNotice({
  catalogError,
  catalogStatus,
  emptyHint,
  isEmpty,
  manageHref,
  manageLabel,
  onReloadCatalog,
}: {
  catalogError?: string;
  catalogStatus: QrAccountCatalogState['status'];
  emptyHint: string;
  isEmpty: boolean;
  manageHref: string;
  manageLabel: string;
  onReloadCatalog: () => void;
}) {
  const { t } = useTranslation();
  if (catalogStatus === 'error') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200"
      >
        <span>{catalogError || t('admin.authSettings.errors.qrAccountsFallback')}</span>
        <button
          type="button"
          onClick={onReloadCatalog}
          className="rounded border border-amber-300 px-2 py-1 font-medium text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:text-amber-100 dark:hover:bg-amber-500/20"
        >
          {t('admin.authSettings.actions.reloadAccounts')}
        </button>
      </div>
    );
  }
  if (catalogStatus === 'loading') {
    return (
      <p className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        {t('admin.authSettings.qrAccounts.loading')}
      </p>
    );
  }
  if (!isEmpty) {
    return null;
  }
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-slate-200 px-3 py-4 text-center dark:border-white/10">
      <p className="text-xs text-slate-500 dark:text-slate-400">{emptyHint}</p>
      <a
        href={manageHref}
        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        {manageLabel}
      </a>
    </div>
  );
}

function StatusPill({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}) {
  const toneClass = tone === 'success'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
    : tone === 'warning'
      ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300'
      : tone === 'danger'
        ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300'
        : 'border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300';
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneClass}`}>
      {children}
    </span>
  );
}

function NumberField({
  label,
  hint,
  max,
  min,
  onChange,
  value,
}: {
  label: string;
  hint?: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </label>
      <input
        type="number"
        aria-label={label}
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10);
          if (Number.isFinite(next)) {
            onChange(next);
          }
        }}
        className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
      />
      {hint ? (
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function toAuthSettingsForm(record: Record<string, unknown>): AuthSettingsForm {
  return {
    accountScopePolicy: readAccountScopePolicy(record.accountScopePolicy),
    leftRailMode: readLeftRailMode(record.leftRailMode),
    loginMethods: loginMethods(record.loginMethods),
    oauthLoginEnabled: readBooleanSetting(record.oauthLoginEnabled, DEFAULT_AUTH_SETTINGS_FORM.oauthLoginEnabled, 'oauthLoginEnabled'),
    oauthProviders: normalizeOAuthProviders(Array.isArray(record.oauthProviders) ? record.oauthProviders : DEFAULT_AUTH_SETTINGS_FORM.oauthProviders),
    oauthRegion: readOAuthRegion(record.oauthRegion),
    qrLoginEnabled: readBooleanSetting(record.qrLoginEnabled, DEFAULT_AUTH_SETTINGS_FORM.qrLoginEnabled, 'qrLoginEnabled'),
    qrLoginType: readQrLoginType(record.qrLoginType),
    sessionTtlDays: readSessionTtlDays(record.sessionTtlDays),
    sessionTtlDaysMax: readSessionTtlDaysMax(record.sessionTtlDaysMax),
    recoveryMethods: recoveryMethods(record.recoveryMethods),
    registerMethods: registerMethods(record.registerMethods),
    verificationPolicy: readVerificationPolicy(record.verificationPolicy),
    inviteCodePolicy: readInviteCodePolicy(record.inviteCodePolicy),
    wechat: readWechatSettings(record.wechat),
  };
}

export function toAuthSettingsRequest(form: AuthSettingsForm): AdminAuthSettingsUpdateRequest {
  const qrLoginEnabled = form.leftRailMode === 'qr-only' ? true : form.qrLoginEnabled;
  const qrLoginType = readQrLoginType(form.qrLoginType);
  const oauthRegion = readRequiredOAuthRegion(form.oauthRegion);
  const wechat = normalizeWechatSettings(form.wechat);
  validateQrLoginChannelAssociation(qrLoginEnabled, qrLoginType, wechat);
  if (!form.accountScopePolicy.personalLoginEnabled && !form.accountScopePolicy.enterpriseLoginEnabled) {
    throw new Error('accountScopePolicy must enable at least one login channel');
  }
  return {
    accountScopePolicy: { ...form.accountScopePolicy },
    leftRailMode: qrLoginEnabled ? form.leftRailMode : form.leftRailMode === 'qr-only' ? 'highlights-only' : form.leftRailMode,
    loginMethods: effectiveLoginMethods(form),
    oauthLoginEnabled: form.oauthLoginEnabled,
    oauthProviders: normalizeOAuthProviders(form.oauthProviders),
    oauthRegion,
    qrLoginEnabled,
    qrLoginType,
    sessionTtlDays: normalizeSessionTtlDays(form.sessionTtlDays, form.sessionTtlDaysMax),
    recoveryMethods: [...form.recoveryMethods],
    registerMethods: [...form.registerMethods],
    verificationPolicy: { ...form.verificationPolicy },
    inviteCodePolicy: { ...form.inviteCodePolicy },
    wechat,
  };
}

function effectiveLoginMethods(form: AuthSettingsForm): LoginMethod[] {
  const selected = new Set(form.loginMethods);
  if (form.verificationPolicy.emailCodeLoginEnabled) {
    selected.add('emailCode');
  } else {
    selected.delete('emailCode');
  }
  if (form.verificationPolicy.phoneCodeLoginEnabled) {
    selected.add('phoneCode');
  } else {
    selected.delete('phoneCode');
  }
  if (selected.size === 0) {
    selected.add('password');
  }
  return LOGIN_METHOD_OPTIONS
    .map((option) => option.value)
    .filter((value) => selected.has(value));
}

function readSessionTtlDays(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  return isSessionTtlDays(parsed) ? parsed : DEFAULT_SESSION_TTL_DAYS;
}

function readSessionTtlDaysMax(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  return Number.isInteger(parsed) && parsed >= MIN_SESSION_TTL_DAYS && parsed <= MAX_SESSION_TTL_DAYS
    ? parsed
    : DEFAULT_SESSION_TTL_DAYS;
}

function isSessionTtlDays(value: number): boolean {
  return isSessionTtlDaysWithin(value, MAX_SESSION_TTL_DAYS);
}

function isSessionTtlDaysWithin(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= MIN_SESSION_TTL_DAYS && value <= max;
}

function normalizeSessionTtlDays(value: number, max: number): number {
  if (!isSessionTtlDaysWithin(value, max)) {
    throw new Error(
      `sessionTtlDays must be between ${MIN_SESSION_TTL_DAYS} and ${max}`,
    );
  }
  return value;
}

function updateVerificationPolicy(
  key: keyof AuthSettingsForm['verificationPolicy'],
  value: boolean,
  setForm: React.Dispatch<React.SetStateAction<AuthSettingsForm>>,
) {
  setForm((current) => ({
    ...current,
    loginMethods: nextLoginMethodsForVerificationPolicy(current, key, value),
    verificationPolicy: {
      ...current.verificationPolicy,
      [key]: value,
    },
  }));
}

function withLoginMethods(current: AuthSettingsForm, loginMethods: LoginMethod[]): AuthSettingsForm {
  const nextLoginMethods: LoginMethod[] = loginMethods.length > 0 ? loginMethods : ['password'];
  return {
    ...current,
    loginMethods: nextLoginMethods,
    verificationPolicy: {
      ...current.verificationPolicy,
      emailCodeLoginEnabled: nextLoginMethods.includes('emailCode'),
      phoneCodeLoginEnabled: nextLoginMethods.includes('phoneCode'),
    },
  };
}

function nextLoginMethodsForVerificationPolicy(
  current: AuthSettingsForm,
  key: keyof AuthSettingsForm['verificationPolicy'],
  value: boolean,
): LoginMethod[] {
  if (key !== 'emailCodeLoginEnabled' && key !== 'phoneCodeLoginEnabled') {
    return current.loginMethods;
  }
  const selected = new Set(current.loginMethods);
  const method = key === 'emailCodeLoginEnabled' ? 'emailCode' : 'phoneCode';
  if (value) {
    selected.add(method);
  } else {
    selected.delete(method);
  }
  if (selected.size === 0) {
    selected.add('password');
  }
  return LOGIN_METHOD_OPTIONS
    .map((option) => option.value)
    .filter((item) => selected.has(item));
}

function loginMethods(value: unknown): LoginMethod[] {
  return filteredOptions(value, LOGIN_METHOD_OPTIONS.map((option) => option.value), DEFAULT_AUTH_SETTINGS_FORM.loginMethods);
}

function registerMethods(value: unknown): RegisterMethod[] {
  return filteredOptions(
    value,
    REGISTER_METHOD_OPTIONS.map((option) => option.value),
    DEFAULT_AUTH_SETTINGS_FORM.registerMethods,
    true,
  );
}

function recoveryMethods(value: unknown): RecoveryMethod[] {
  return filteredOptions(
    value,
    RECOVERY_METHOD_OPTIONS.map((option) => option.value),
    DEFAULT_AUTH_SETTINGS_FORM.recoveryMethods,
    true,
  );
}

function filteredOptions<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T[],
  allowEmpty = false,
): T[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const allowedSet = new Set<string>(allowed);
  const filtered = value.filter((item): item is T => typeof item === 'string' && allowedSet.has(item));
  return filtered.length > 0 || allowEmpty ? filtered : [...fallback];
}

export function formatOAuthProviders(values: readonly string[]): string {
  return normalizeOAuthProviders(values).join(', ');
}

export function parseOAuthProviderText(value: string): string[] {
  return normalizeOAuthProviders(value.split(/[\s,]+/u));
}

function normalizeOAuthProviders(values: readonly unknown[]): string[] {
  if (values.length > 16) {
    throw new Error('oauthProviders must include at most 16 items');
  }
  const normalized: string[] = [];
  for (const item of values) {
    if (typeof item !== 'string') {
      throw new Error('oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen');
    }
    const value = item.trim();
    if (!value) {
      continue;
    }
    if (value.length > 64 || !/^[A-Za-z0-9_-]+$/.test(value)) {
      throw new Error('oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen');
    }
    if (!normalized.includes(value)) {
      normalized.push(value);
    }
  }
  return normalized;
}

function readWechatSettings(value: unknown): WechatSettingsForm {
  if (!isRecord(value)) {
    return { ...DEFAULT_AUTH_SETTINGS_FORM.wechat };
  }
  return {
    webLoginOrigin: readTrimmedString(value.webLoginOrigin),
    officialAccount: readOfficialAccount(value.officialAccount),
    miniProgram: readMiniProgram(value.miniProgram),
  };
}

function readOfficialAccount(value: unknown): AdminAuthWechatOfficialAccount | null {
  if (!isRecord(value)) {
    return null;
  }
  const accountId = readTrimmedString(value.accountId);
  if (!accountId) {
    return null;
  }
  const appId = readTrimmedString(value.appId);
  const displayName = readTrimmedString(value.displayName) || appId || accountId;
  const originalId = readTrimmedString(value.originalId);
  const scene = readTrimmedString(value.scene);
  return {
    accountId,
    displayName,
    appId,
    ...(originalId ? { originalId } : {}),
    ...(scene ? { scene } : {}),
  };
}

function readMiniProgram(value: unknown): AdminAuthWechatMiniProgram | null {
  if (!isRecord(value)) {
    return null;
  }
  const accountId = readTrimmedString(value.accountId);
  if (!accountId) {
    return null;
  }
  const appId = readTrimmedString(value.appId);
  const displayName = readTrimmedString(value.displayName) || appId || accountId;
  return {
    accountId,
    displayName,
    appId,
    path: readTrimmedString(value.path) || DEFAULT_MINI_PROGRAM_PATH,
    env: readWechatEnv(value.env),
  };
}

/** Normalizes the form half into the persisted association payload. */
function normalizeWechatSettings(value: WechatSettingsForm): AdminAuthWechatSettings {
  const webLoginOrigin = value.webLoginOrigin.trim().replace(/\/+$/u, '');
  if (webLoginOrigin) {
    validateHttpOrigin('wechat.webLoginOrigin', webLoginOrigin);
  }
  const miniPath = value.miniProgram?.path.trim() || DEFAULT_MINI_PROGRAM_PATH;
  if (value.miniProgram) {
    validateMiniProgramPath(miniPath);
  }
  return {
    webLoginOrigin,
    officialAccount: value.officialAccount
      ? {
        accountId: value.officialAccount.accountId.trim(),
        displayName: value.officialAccount.displayName.trim(),
        appId: value.officialAccount.appId.trim(),
        ...(value.officialAccount.originalId?.trim()
          ? { originalId: value.officialAccount.originalId.trim() }
          : {}),
        ...(value.officialAccount.scene?.trim()
          ? { scene: value.officialAccount.scene.trim() }
          : {}),
      }
      : null,
    miniProgram: value.miniProgram
      ? {
        accountId: value.miniProgram.accountId.trim(),
        displayName: value.miniProgram.displayName.trim(),
        appId: value.miniProgram.appId.trim(),
        path: miniPath,
        env: value.miniProgram.env,
      }
      : null,
  };
}

function validateQrLoginChannelAssociation(
  qrLoginEnabled: boolean,
  qrLoginType: QrLoginType,
  wechat: AdminAuthWechatSettings,
): void {
  if (!qrLoginEnabled) {
    return;
  }
  if (qrLoginType === 'official' && !wechat.officialAccount) {
    throw new Error('wechat.officialAccount is required when official QR login is enabled');
  }
  if (qrLoginType === 'mini' && !wechat.miniProgram) {
    throw new Error('wechat.miniProgram is required when mini QR login is enabled');
  }
}

/**
 * Pre-save guard so a missing association is reported next to the form
 * instead of as a raw backend problem detail.
 *
 * Returns an i18n key; the caller translates it with its own binder.
 */
function qrChannelIssueKey(form: AuthSettingsForm): string | null {
  if (!form.qrLoginEnabled) {
    return null;
  }
  if (form.qrLoginType === 'official' && !form.wechat.officialAccount) {
    return 'admin.authSettings.errors.qrOfficialAccountRequired';
  }
  if (form.qrLoginType === 'mini' && !form.wechat.miniProgram) {
    return 'admin.authSettings.errors.qrMiniProgramRequired';
  }
  const webLoginOrigin = form.wechat.webLoginOrigin.trim();
  if (form.qrLoginType === 'web' && webLoginOrigin && !isHttpOrigin(webLoginOrigin)) {
    return 'admin.authSettings.errors.qrWebLoginOriginInvalid';
  }
  return null;
}

/** Scheme + authority only: the login path and query are system-owned. */
function isHttpOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:')
      && !parsed.username
      && !parsed.password
      && parsed.pathname === '/'
      && !parsed.search
      && !parsed.hash;
  } catch {
    return false;
  }
}

function validateHttpOrigin(field: string, value: string): void {
  if (!isHttpOrigin(value)) {
    throw new Error(`${field} must be an http(s) origin without a path, query, or fragment`);
  }
}

function validateMiniProgramPath(value: string): void {
  if (!value || value.startsWith('/') || value.includes('?') || value.includes('#')) {
    throw new Error('mini program path must not start with slash or contain query or fragment');
  }
}

function readTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readLeftRailMode(value: unknown): LeftRailMode {
  if (value === 'auto' || value === 'highlights-only' || value === 'qr-only') {
    return value;
  }
  throw new Error('leftRailMode must be one of auto, highlights-only, qr-only');
}

function readQrLoginType(value: unknown): QrLoginType {
  if (value === 'web' || value === 'official' || value === 'mini') {
    return value;
  }
  if (value === 'sdkwork_app' || value === 'sdkwork-app') {
    return 'web';
  }
  if (value === 'wechat_official_account' || value === 'wechat-official-account' || value === 'wechat-official') {
    return 'official';
  }
  if (value === 'wechat_mini_program' || value === 'wechat-mini-program' || value === 'miniapp') {
    return 'mini';
  }
  throw new Error('qrLoginType must be one of web, official, mini');
}

function readWechatEnv(value: unknown): WechatEnv {
  if (value === 'release' || value === 'trial' || value === 'develop') {
    return value;
  }
  return 'release';
}

function readOAuthRegion(value: unknown): OAuthRegion {
  if (value === undefined || value === null || value === '') {
    return 'mainland';
  }
  return readRequiredOAuthRegion(value);
}

function readRequiredOAuthRegion(value: unknown): OAuthRegion {
  if (value === 'mainland' || value === 'overseas') {
    return value;
  }
  throw new Error('oauthRegion must be one of mainland, overseas');
}

function readBooleanSetting(value: unknown, fallback: boolean, key: string): boolean {
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  throw new Error(`${key} must be a boolean`);
}

function readVerificationPolicy(value: unknown): AuthSettingsForm['verificationPolicy'] {
  if (!isRecord(value)) {
    return { ...DEFAULT_AUTH_SETTINGS_FORM.verificationPolicy };
  }
  return {
    emailCodeLoginEnabled: readBooleanSetting(value.emailCodeLoginEnabled, false, 'verificationPolicy.emailCodeLoginEnabled'),
    emailRegistrationVerificationRequired: readBooleanSetting(
      value.emailRegistrationVerificationRequired,
      false,
      'verificationPolicy.emailRegistrationVerificationRequired',
    ),
    phoneCodeLoginEnabled: readBooleanSetting(value.phoneCodeLoginEnabled, false, 'verificationPolicy.phoneCodeLoginEnabled'),
    phoneRegistrationVerificationRequired: readBooleanSetting(
      value.phoneRegistrationVerificationRequired,
      false,
      'verificationPolicy.phoneRegistrationVerificationRequired',
    ),
  };
}

function readInviteCodePolicy(value: unknown): AuthSettingsForm['inviteCodePolicy'] {
  if (!isRecord(value)) {
    return { ...DEFAULT_AUTH_SETTINGS_FORM.inviteCodePolicy };
  }
  return {
    registerRequired: readBooleanSetting(value.registerRequired, false, 'inviteCodePolicy.registerRequired'),
    loginRequired: readBooleanSetting(value.loginRequired, false, 'inviteCodePolicy.loginRequired'),
  };
}

function readAccountScopePolicy(value: unknown): AccountScopePolicyForm {
  const fallback = DEFAULT_AUTH_SETTINGS_FORM.accountScopePolicy;
  if (!isRecord(value)) {
    return { ...fallback };
  }
  return {
    personalLoginEnabled: readBooleanSetting(
      value.personalLoginEnabled,
      fallback.personalLoginEnabled,
      'accountScopePolicy.personalLoginEnabled',
    ),
    enterpriseLoginEnabled: readBooleanSetting(
      value.enterpriseLoginEnabled,
      fallback.enterpriseLoginEnabled,
      'accountScopePolicy.enterpriseLoginEnabled',
    ),
    personalRegistrationEnabled: readBooleanSetting(
      value.personalRegistrationEnabled,
      fallback.personalRegistrationEnabled,
      'accountScopePolicy.personalRegistrationEnabled',
    ),
    enterpriseRegistrationEnabled: readBooleanSetting(
      value.enterpriseRegistrationEnabled,
      fallback.enterpriseRegistrationEnabled,
      'accountScopePolicy.enterpriseRegistrationEnabled',
    ),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function providerLabel(value: string): string {
  if (value === 'wechat') return 'WeChat';
  if (value === 'alipay') return 'Alipay';
  if (value === 'douyin') return 'Douyin';
  if (value === 'google') return 'Google';
  if (value === 'github') return 'GitHub';
  return value;
}

function errorMessage(error: unknown, fallback: string, t?: (key: string, options?: { defaultValue?: string } & Record<string, unknown>) => string): string {
  return getLoadErrorMessage(error, fallback, t);
}
