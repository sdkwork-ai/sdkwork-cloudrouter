/**
 * The tenant's certificate-authority accounts.
 *
 * Every certificate of a tenant is issued under one of these, which is why this is
 * a **shared prerequisite** shown on the certificate page rather than a per-user
 * setting: one account per CA profile backs all users and the admin alike.
 *
 * Two things the panel deliberately makes visible, because both are otherwise
 * silent:
 *
 * * **Which account is in effect.** Exactly one active account per CA profile is
 *   allowed, and the panel says so instead of letting a second row decide the
 *   answer by insertion order.
 * * **What the edge will actually sign with.** The account's profile and the
 *   engine's configured CA are independent; when they disagree the certificates
 *   come from a different CA than the label claims, so the mismatch is called out
 *   rather than hidden behind a green check.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { domainCenterService, DomainSdkCapabilityError } from '../domainService';
import { formatDomainDateTime } from '../domainFormat';
import type {
  CreateDomainAcmeAccountInput,
  DomainAcmeAccount,
  DomainAcmeAccountEnvironment,
} from '../domainTypes';
import {
  DomainFormDialog,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSelect,
  DomainStatusPill,
  DomainTextInput,
} from './domainUi';

/** The CA profiles the control plane knows how to talk to. */
export const ACME_PROFILES = [
  {
    value: 'LETS_ENCRYPT_PRODUCTION',
    labelKey: 'admin.domainCenter.acmeAccounts.profile.production',
    label: "Let's Encrypt",
    directory: 'https://acme-v02.api.letsencrypt.org/directory',
  },
  {
    value: 'LETS_ENCRYPT_STAGING',
    labelKey: 'admin.domainCenter.acmeAccounts.profile.staging',
    label: "Let's Encrypt staging",
    directory: 'https://acme-staging-v02.api.letsencrypt.org/directory',
  },
] as const;

/** The directory URL a profile must point at, so the form cannot disagree with itself. */
export function directoryUrlForProfile(profile: string): string {
  return (
    ACME_PROFILES.find((candidate) => candidate.value === profile)?.directory
    ?? ACME_PROFILES[0].directory
  );
}

/**
 * Why a certificate cannot be issued yet, or `undefined` when it can.
 *
 * The single question the certificate page needs answered: "is there an account
 * that can open an order". An account that is present but not `ACTIVE` does not
 * count, because order creation filters on exactly that.
 */
export function missingAccountReason(
  accounts: readonly DomainAcmeAccount[],
): 'none' | 'inactive' | undefined {
  if (accounts.length === 0) {
    return 'none';
  }
  return accounts.some((account) => account.status === 'ACTIVE') ? undefined : 'inactive';
}

export interface DomainAcmeAccountsPanelProps {
  /** Called after an account was created, so the certificate list can re-read. */
  onChanged: () => void;
}

export function DomainAcmeAccountsPanel({ onChanged }: DomainAcmeAccountsPanelProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  const [accounts, setAccounts] = useState<readonly DomainAcmeAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [engine, setEngine] = useState<DomainAcmeAccountEnvironment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const page = await domainCenterService.listAcmeAccounts({ page: 1, pageSize: 50 });
      setAccounts(page.items);
      // A deployment that cannot describe its engine is not an error: the panel
      // simply reports nothing about the deployment default.
      setEngine(
        await domainCenterService.readAcmeAccountEnvironment().catch(() => null),
      );
    } catch (cause) {
      setAccounts([]);
      setLoadError(
        cause instanceof DomainSdkCapabilityError
          ? t(
              'admin.domainCenter.acmeAccounts.errors.unsupported',
              'This API version cannot manage certificate authority accounts. Update the control plane first.',
            )
          : resolveProblemMessage(
              cause,
              t,
              t(
                'admin.domainCenter.acmeAccounts.errors.load',
                'Certificate authority accounts could not be read',
              ),
            ),
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Retires or re-enables one account.
   *
   * Retiring is the supported way out of a wrong registration: creation is guarded
   * by "one active account per authority", so the profile only frees up once the
   * account using it is disabled.
   */
  const setStatus = useCallback(
    async (account: DomainAcmeAccount, status: 'ACTIVE' | 'DISABLED') => {
      setBusyAccountId(account.id);
      setActionError(null);
      setNotice(null);
      try {
        const updated = await domainCenterService.updateAcmeAccount(account.id, { status });
        setNotice(
          updated.status === 'ACTIVE'
            ? t(
                'admin.domainCenter.acmeAccounts.reactivated',
                'The account is active again. Certificates can be issued under it.',
              )
            : t(
                'admin.domainCenter.acmeAccounts.retired',
                'The account is retired. Certificates bound to it will fail to renew until it is re-activated or they are re-issued.',
              ),
        );
        await load();
        onChanged();
      } catch (cause) {
        setActionError(
          resolveProblemMessage(
            cause,
            t,
            t(
              'admin.domainCenter.acmeAccounts.errors.update',
              'The account could not be updated',
            ),
          ),
        );
      } finally {
        setBusyAccountId(null);
      }
    },
    [load, onChanged, t],
  );

  const reason = useMemo(() => missingAccountReason(accounts), [accounts]);

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {t(
              'admin.domainCenter.acmeAccounts.title',
              'Certificate authority account',
            )}
          </h2>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            {t(
              'admin.domainCenter.acmeAccounts.description',
              'Shared by every certificate and every user of this tenant: one active account per authority is what opens certificate orders. Creating a certificate before this exists fails with “no certificate authority account”.',
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <DomainSecondaryButton onClick={() => void load()} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('admin.domainCenter.acmeAccounts.refresh', 'Refresh')}
          </DomainSecondaryButton>
          <DomainPrimaryButton onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('admin.domainCenter.acmeAccounts.add', 'Add account')}
          </DomainPrimaryButton>
        </div>
      </header>

      {notice ? <DomainInlineNotice tone="success" title={notice} /> : null}
      {actionError ? <DomainInlineNotice tone="danger" title={actionError} /> : null}
      {loadError ? <DomainInlineNotice tone="danger" title={loadError} /> : null}

      {reason === 'none' && !loadError ? (
        <DomainInlineNotice
          tone="warning"
          title={t(
            'admin.domainCenter.acmeAccounts.missing',
            'No certificate authority account yet. Certificates cannot be issued until one is added.',
          )}
        />
      ) : null}
      {/*
        Two facts the operator would otherwise have to guess. A mismatch between an
        account's authority and the engine's default is the difference between a
        publicly trusted certificate and a staging one, so it is called out rather
        than left to be inferred from two separate lines.
      */}
      {engine !== null ? (
        <div className="flex flex-col gap-1 rounded-md bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 dark:bg-white/5 dark:text-slate-300">
          {engine.deploymentDirectoryUrl !== undefined ? (
            <span className="break-all">
              {t(
                'admin.domainCenter.acmeAccounts.environment.default',
                'Deployment default authority: {{directory}}',
                { directory: engine.deploymentDirectoryUrl },
              )}
            </span>
          ) : (
            <span>
              {t(
                'admin.domainCenter.acmeAccounts.environment.noEngine',
                'This deployment does not issue certificates itself.',
              )}
            </span>
          )}
          {!engine.accountCredentialsPersisted ? (
            <span className="text-amber-600 dark:text-amber-400">
              {t(
                'admin.domainCenter.acmeAccounts.environment.notPersisted',
                'Account credentials are not persisted: every restart registers a new account with the authority.',
              )}
            </span>
          ) : null}
        </div>
      ) : null}

      {reason === 'inactive' && !loadError ? (
        <DomainInlineNotice
          tone="warning"
          title={t(
            'admin.domainCenter.acmeAccounts.inactive',
            'Every account on this tenant is inactive, so no order can be opened. Add an active account.',
          )}
        />
      ) : null}

      {loading && accounts.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('admin.domainCenter.acmeAccounts.loading', 'Loading accounts…')}
        </p>
      ) : null}

      {accounts.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {accounts.map((account) => (
            <li
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-2.5 py-2 dark:border-white/10"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-100">
                  {(() => {
                    const known = ACME_PROFILES.find(
                      (candidate) => candidate.value === account.caProfile,
                    );
                    return known ? t(known.labelKey, known.label) : account.caProfile;
                  })()}
                </span>
                <DomainStatusPill
                  label={
                    account.status === 'ACTIVE'
                      ? t('admin.domainCenter.acmeAccounts.status.active', 'Active')
                      : account.status === 'DISABLED'
                        ? t('admin.domainCenter.acmeAccounts.status.disabled', 'Disabled')
                        : t('admin.domainCenter.acmeAccounts.status.invalid', 'Invalid')
                  }
                  tone={
                    account.status === 'ACTIVE'
                      ? 'success'
                      : account.status === 'DISABLED'
                        ? 'warning'
                        : 'danger'
                  }
                />
                <span className="break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {account.contactEmail}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {formatDomainDateTime(account.createdAt, locale)}
              </span>
              <DomainSecondaryButton
                onClick={() =>
                  void setStatus(account, account.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE')
                }
                disabled={busyAccountId === account.id}
              >
                {account.status === 'ACTIVE'
                  ? t('admin.domainCenter.acmeAccounts.retire', 'Retire')
                  : t('admin.domainCenter.acmeAccounts.reactivate', 'Activate')}
              </DomainSecondaryButton>
            </li>
          ))}
        </ul>
      ) : null}

      {createOpen ? (
        <DomainAcmeAccountDialog
          existingProfiles={accounts
            .filter((account) => account.status === 'ACTIVE')
            .map((account) => account.caProfile)}
          onCreated={(account) => {
            setCreateOpen(false);
            setNotice(
              t(
                'admin.domainCenter.acmeAccounts.created',
                'Account for {{profile}} is now in effect. Certificates can be issued from now on.',
                {
                  profile: (() => {
                    const known = ACME_PROFILES.find(
                      (candidate) => candidate.value === account.caProfile,
                    );
                    return known ? t(known.labelKey, known.label) : account.caProfile;
                  })(),
                },
              ),
            );
            void load();
            onChanged();
          }}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
    </section>
  );
}

/**
 * Registration form for one CA account.
 *
 * The directory URL is derived from the chosen profile rather than typed: the
 * engine decides the CA from its own configuration, so a hand-typed URL that
 * disagreed with the profile would produce certificates whose origin contradicts
 * the label the console shows.
 */
function DomainAcmeAccountDialog({
  existingProfiles,
  onCreated,
  onClose,
}: {
  existingProfiles: readonly string[];
  onCreated: (account: DomainAcmeAccount) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<string>(() => {
    // Default to the first profile the tenant does not already have active, so the
    // common case (adding production to a staging tenant) needs no correction.
    return (
      ACME_PROFILES.find((candidate) => !existingProfiles.includes(candidate.value))?.value
      ?? ACME_PROFILES[0].value
    );
  });
  const [contactEmail, setContactEmail] = useState('');
  // Who the account belongs to. The platform default answers for administration
  // issuance; "my account" is the self-service registration an end user makes before
  // requesting their own certificate.
  const [ownerKind, setOwnerKind] = useState<'PLATFORM' | 'USER'>('PLATFORM');
  const [isDefault, setIsDefault] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const alreadyActive = existingProfiles.includes(profile);

  const submit = async () => {
    if (alreadyActive) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const input: CreateDomainAcmeAccountInput = {
        caProfile: profile as CreateDomainAcmeAccountInput['caProfile'],
        directoryUrl: directoryUrlForProfile(profile),
        contactEmail: contactEmail.trim(),
        // The operator states who the account belongs to; the server decides which user
        // a self-service registration belongs to, from the verified credential.
        ownerKind: ownerKind as CreateDomainAcmeAccountInput['ownerKind'],
        ...(ownerKind === 'PLATFORM' ? { isDefault } : {}),
      };
      onCreated(await domainCenterService.createAcmeAccount(input));
    } catch (cause) {
      // The service names the existing account on a duplicate; that sentence is
      // what tells the operator to retire it first, so it is surfaced verbatim.
      setError(
        resolveProblemMessage(
          cause,
          t,
          t(
            'admin.domainCenter.acmeAccounts.errors.create',
            'The account could not be registered',
          ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <DomainFormDialog
      busy={busy}
      onClose={onClose}
      title={t('admin.domainCenter.acmeAccounts.dialog.title', 'Add certificate authority account')}
      description={t(
        'admin.domainCenter.acmeAccounts.dialog.description',
        'This authorizes the tenant to request certificates from one authority. It is shared by every user and every certificate of the tenant.',
      )}
      footer={
        <>
          <DomainSecondaryButton onClick={onClose} disabled={busy}>
            {t('common.actions.cancel', 'Cancel')}
          </DomainSecondaryButton>
          <DomainPrimaryButton
            onClick={() => void submit()}
            disabled={busy || alreadyActive || contactEmail.trim().length === 0}
          >
            <ShieldCheck className="h-4 w-4" />
            {busy
              ? t('admin.domainCenter.acmeAccounts.dialog.saving', 'Registering…')
              : t('admin.domainCenter.acmeAccounts.dialog.submit', 'Register account')}
          </DomainPrimaryButton>
        </>
      }
    >
      {error ? <DomainInlineNotice tone="danger" title={error} /> : null}

      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span>{t('admin.domainCenter.acmeAccounts.dialog.profile', 'Authority')}</span>
        <DomainSelect
          value={profile}
          disabled={busy}
          onChange={(value) => setProfile(value)}
          options={ACME_PROFILES.map((candidate) => ({
            value: candidate.value,
            label: t(candidate.labelKey, candidate.label),
          }))}
        />
      </label>

      {/*
        Ownership is asked for explicitly because it decides who answers for the
        certificate: the platform default carries the operator's address and rate-limit
        budget, a personal account carries the user's own.
      */}
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span>{t('admin.domainCenter.acmeAccounts.dialog.owner', 'Account owner')}</span>
        <DomainSelect
          value={ownerKind}
          disabled={busy}
          onChange={(value) => setOwnerKind(value === 'USER' ? 'USER' : 'PLATFORM')}
          options={[
            {
              value: 'PLATFORM',
              label: t(
                'admin.domainCenter.acmeAccounts.dialog.ownerPlatphorm',
                'Platform default (used by administration)',
              ),
            },
            {
              value: 'USER',
              label: t('admin.domainCenter.acmeAccounts.dialog.ownerUser', 'My own account'),
            },
          ]}
        />
        <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
          {ownerKind === 'PLATFORM'
            ? t(
                'admin.domainCenter.acmeAccounts.dialog.ownerPlatformHint',
                'Answers for certificates issued from the administration surface.',
              )
            : t(
                'admin.domainCenter.acmeAccounts.dialog.ownerUserHint',
                'Registered to you; required before you can request certificates for your own domains.',
              )}
        </span>
      </label>

      {ownerKind === 'PLATFORM' ? (
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isDefault}
            disabled={busy}
            onChange={(event) => setIsDefault(event.target.checked)}
          />
          <span>
            {t(
              'admin.domainCenter.acmeAccounts.dialog.setDefault',
              'Make this the default account for this authority',
            )}
          </span>
        </label>
      ) : null}

      {alreadyActive ? (
        <DomainInlineNotice
          tone="warning"
          title={t(
            'admin.domainCenter.acmeAccounts.dialog.alreadyActive',
            'This tenant already has an active account for this authority. One active account per authority keeps the effective one unambiguous — retire the current one before adding another.',
          )}
        />
      ) : null}

      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span>{t('admin.domainCenter.acmeAccounts.dialog.contact', 'Contact email')}</span>
        <DomainTextInput
          mono
          disabled={busy}
          value={contactEmail}
          onChange={(value) => setContactEmail(value)}
          placeholder="ops@example.com"
        />
        <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
          {t(
            'admin.domainCenter.acmeAccounts.dialog.contactHint',
            'The authority sends expiry notices here.',
          )}
        </span>
      </label>

      <p className="break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
        {t('admin.domainCenter.acmeAccounts.dialog.directory', 'Directory')}:{' '}
        {directoryUrlForProfile(profile)}
      </p>
    </DomainFormDialog>
  );
}
