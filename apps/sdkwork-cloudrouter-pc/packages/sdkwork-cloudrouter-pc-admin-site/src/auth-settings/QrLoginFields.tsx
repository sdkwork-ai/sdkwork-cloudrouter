import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Loader2, MessageCircle, Smartphone } from 'lucide-react';
import type {
  AdminAuthWechatMiniProgram,
  AdminAuthWechatOfficialAccount,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { useTranslation } from 'react-i18next';
import {
  buildPortalScanLoginUrl,
  PORTAL_SCAN_LOGIN_SUFFIX,
  resolvePlatformPortalOrigin,
  type OauthQrResourceAccount,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  DEFAULT_MINI_PROGRAM_PATH,
  OAUTH_MINI_PROGRAMS_PATH,
  OAUTH_OFFICIAL_ACCOUNTS_PATH,
  QR_LOGIN_TYPE_OPTIONS,
  WECHAT_ENV_OPTIONS,
  type QrAccountCatalogState,
  type QrLoginType,
  type WechatEnv,
} from './authSettingsModel';
import { StatusPill } from './AuthSettingsPrimitives';

/**
 * QR channel cards.
 *
 * The channel decides which association powers scan login, so it is presented
 * as a radio group of described choices instead of a bare segmented control:
 * an operator picking the official-account channel must understand that it
 * uses an account they already configured under OAuth.
 */
export function QrChannelSelector({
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
export function WebLoginOriginField({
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

export function OfficialAccountAssociation({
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

export function MiniProgramAssociation({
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
  const linked = association;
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

function readWechatEnv(value: string): WechatEnv {
  if (value === 'release' || value === 'trial' || value === 'develop') {
    return value;
  }
  return 'release';
}
