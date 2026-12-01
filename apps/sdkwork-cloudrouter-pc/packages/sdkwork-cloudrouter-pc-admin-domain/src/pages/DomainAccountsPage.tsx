import { useState } from 'react';
import { KeyRound, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { AdminTableShell, ConfirmDialog, resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { DomainPaginationFooter } from '../components/DomainPaginationFooter';
import {
  DomainCheckbox,
  DomainField,
  DomainFormDialog,
  DomainIconButton,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSectionIntro,
  DomainSelect,
  DomainStateRows,
  DomainStatusPill,
  DomainTableHead,
  DomainTableRefreshingBar,
  DomainTextInput,
} from '../components/domainUi';
import { domainCenterService } from '../domainService';
import {
  cloudAccountScopeLabel,
  cloudAccountStatusLabel,
  cloudAccountStatusTone,
  dnsProviderLabelOf,
  translateDomainLabel,
} from '../domainLabels';
import type { DomainCloudAccount } from '../domainTypes';
import { useDomainDebouncedValue } from '../hooks/useDomainDebouncedValue';
import { useDomainPagedList } from '../hooks/useDomainPagedList';
import {
  useDomainCloudAccounts,
  usableDnsAccounts,
} from '../hooks/useDomainResources';
import { useDomainTableScrollReset } from '../hooks/useDomainTableScrollReset';
import {
  toCreateCloudAccountInput,
  toUpdateCloudAccountInput,
  validateCloudAccountEditForm,
  validateCloudAccountForm,
  type DomainCloudAccountEditForm,
  type DomainCloudAccountForm,
  type DomainFieldErrors,
} from '../domainValidation';
const EMPTY_ACCOUNT_FORM: DomainCloudAccountForm = {
  displayName: '',
  accountCode: '',
  dnsProvider: 'ALIYUN_DNS',
  scopeType: 'tenant',
  environment: 'production',
  isDefault: false,
  accessKeyId: '',
  secretAccessKey: '',
  confirmsCredential: false,
};

export function DomainAccountsPage() {
  const { t } = useTranslation();
  const accounts = useDomainCloudAccounts();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDomainDebouncedValue(search);
  const [providerFilter, setProviderFilter] = useState<'ALL' | 'ALIYUN_DNS' | 'DNSPOD' | 'CLOUDFLARE'>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DomainCloudAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DomainCloudAccount | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const keyword = debouncedSearch.trim();

  const table = useDomainPagedList<DomainCloudAccount>({
    queryKey: `accounts|${keyword}|${providerFilter}`,
    load: (page, pageSize) =>
      domainCenterService.listCloudAccounts({
        page,
        pageSize,
        ...(keyword ? { keyword } : {}),
        ...(providerFilter === 'ALL' ? {} : { dnsProvider: providerFilter }),
      }),
  });
  const viewportRef = useDomainTableScrollReset(table.page);
  const filtersActive = keyword.length > 0 || providerFilter !== 'ALL';
  const clearFilters = () => {
    setSearch('');
    setProviderFilter('ALL');
  };

  const usable = usableDnsAccounts(accounts.data).length;

  /**
   * Refreshes both the fleet summary and the visible page after a write.
   *
   * The cards count the whole fleet and the table shows one server page, so a
   * change to a single account moves both; the page is re-queried rather than
   * patched in place because the row's sort position is the server's decision.
   */
  const reloadAll = () => {
    accounts.reload();
    table.reload();
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden">
      <DomainSectionIntro
        title={t('admin.domainCenter.accounts.title', 'DNS automation accounts')}
        description={t(
          'admin.domainCenter.accounts.description',
          'A DNS-capable cloud account is the credential the control plane uses to publish ownership TXT records, present DNS-01 challenges, and sync or edit resolution records. Credentials are held and rotated by the platform account center; this surface only records that one exists.',
        )}
        actions={
          <>
            <DomainSecondaryButton
              onClick={() => {
                accounts.reload();
                table.reload();
              }}
              disabled={accounts.status === 'loading' || table.status === 'loading'}
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  accounts.status === 'loading' || table.status === 'loading' ? 'animate-spin' : ''
                }`}
              />
              {t('admin.domainCenter.actions.refresh', 'Refresh')}
            </DomainSecondaryButton>
            <DomainPrimaryButton onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('admin.domainCenter.accounts.actions.create', 'Add DNS account')}
            </DomainPrimaryButton>
          </>
        }
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
        <AccountMetric
          label={t('admin.domainCenter.accounts.metrics.total', 'Accounts')}
          value={accounts.data.length}
        />
        <AccountMetric
          label={t('admin.domainCenter.accounts.metrics.usable', 'Usable for automation')}
          value={usable}
          tone="text-emerald-600 dark:text-emerald-300"
        />
        <AccountMetric
          label={t('admin.domainCenter.accounts.metrics.missingCredential', 'Missing credential')}
          value={accounts.data.filter((account) => !account.credentialConfigured).length}
          tone="text-amber-600 dark:text-amber-300"
        />
        <AccountMetric
          label={t('admin.domainCenter.accounts.metrics.unsupported', 'No supported family')}
          value={accounts.data.filter((account) => !account.dnsProvider).length}
        />
      </div>

      {filtersActive ? (
        <p className="-mt-1 shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
          {t(
            'admin.domainCenter.accounts.metrics.fleetNote',
            'The cards above count every account; the table below shows the filtered page.',
          )}
        </p>
      ) : null}

      <AdminTableShell
        className="min-h-0 flex-1 rounded-xl dark:bg-[#1a1a1a]"
        aria-busy={table.isRefreshing ? true : undefined}
        viewportRef={viewportRef}
        header={
          <>
            {table.isRefreshing ? (
              <DomainTableRefreshingBar label={t('admin.domainCenter.pagination.loadingPage', 'Loading page')} />
            ) : null}
            <div className="flex flex-col gap-3 border-b border-slate-200 p-3 dark:border-white/10 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
                <div className="relative min-w-0 flex-1 md:min-w-[200px] md:max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t('admin.domainCenter.accounts.search', 'Search account or code')}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-lobster-500 focus:ring-2 focus:ring-lobster-500/15 dark:border-white/10 dark:bg-[#121212] dark:text-white"
                  />
                </div>
                <div className="w-full shrink-0 md:w-44">
                  <DomainSelect
                    value={providerFilter}
                    onChange={setProviderFilter}
                    options={[
                      { value: 'ALL', label: t('admin.domainCenter.accounts.filter.allProviders', 'All providers') },
                      { value: 'ALIYUN_DNS', label: 'Aliyun DNS' },
                      { value: 'DNSPOD', label: 'DNSPod' },
                      { value: 'CLOUDFLARE', label: 'Cloudflare' },
                    ]}
                  />
                </div>
              </div>
            </div>
          </>
        }
        footer={
          <DomainPaginationFooter
            page={table.page}
            pageSize={table.pageSize}
            pageRowCount={table.items.length}
            totalItems={table.totalItems}
            totalPages={table.totalPages}
            hasMore={table.hasMore}
            disabled={table.status === 'loading' || table.isRefreshing}
            totalSummary={table.totalItems !== null
              ? t('admin.domainCenter.accounts.count', '{{count}} accounts', { count: table.totalItems })
              : undefined}
            onPreviousPage={table.goToPreviousPage}
            onNextPage={table.goToNextPage}
            onPageSelect={table.goToPage}
            onPageSizeChange={table.changePageSize}
          />
        }
      >
        <table className="w-full min-w-[1120px] whitespace-nowrap text-left text-sm">
          <DomainTableHead
            columns={[
              t('admin.domainCenter.columns.account', 'Account'),
              t('admin.domainCenter.columns.vendor', 'Vendor'),
              t('admin.domainCenter.columns.dnsProvider', 'DNS provider'),
              t('admin.domainCenter.columns.scope', 'Scope'),
              t('admin.domainCenter.columns.environment', 'Environment'),
              t('admin.domainCenter.columns.credential', 'Credential'),
              t('admin.domainCenter.columns.default', 'Default'),
              t('admin.domainCenter.columns.actions', 'Actions'),
            ]}
          />
          <tbody className="divide-y divide-slate-100 text-xs text-slate-700 dark:divide-white/5 dark:text-slate-300">
            {table.status === 'loading' ? (
              <DomainStateRows colSpan={8} kind="loading" title={t('admin.domainCenter.accounts.loading', 'Loading accounts...')} />
            ) : table.status === 'error' ? (
              <DomainStateRows
                colSpan={8}
                kind="error"
                title={t('admin.domainCenter.accounts.loadError', 'Accounts could not be loaded')}
                description={resolveProblemMessage(table.error, t, t('admin.domainCenter.errors.load', 'Request failed'))}
                onRetry={table.reload}
                retryLabel={t('common.actions.retry', 'Retry')}
              />
            ) : table.items.length === 0 ? (
              <DomainStateRows
                colSpan={8}
                kind="empty"
                title={filtersActive
                  ? t('admin.domainCenter.accounts.emptyFiltered', 'No DNS account matches these filters')
                  : t('admin.domainCenter.accounts.empty', 'No DNS automation account')}
                description={filtersActive
                  ? t(
                      'admin.domainCenter.accounts.emptyFilteredDesc',
                      'Clear the search and provider filters to see every account.',
                    )
                  : t(
                      'admin.domainCenter.accounts.emptyDesc',
                      'Add an Aliyun DNS, DNSPod, or Cloudflare account so certificates can validate through DNS-01 and zones can sync resolution records.',
                    )}
                action={filtersActive
                  ? {
                      label: t('admin.domainCenter.pagination.clearFilters', 'Clear filters'),
                      onClick: clearFilters,
                    }
                  : {
                      label: t('admin.domainCenter.accounts.actions.create', 'Add DNS account'),
                      onClick: () => setCreateOpen(true),
                    }}
              />
            ) : (
              table.items.map((account) => (
                <tr key={account.id} className="transition hover:bg-slate-50 dark:hover:bg-white/5">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 shrink-0 text-lobster-500" />
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-slate-900 dark:text-white">
                          {account.displayName}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {account.accountCode}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{account.vendorCode}</td>
                  <td className="px-4 py-3">
                    {translateDomainLabel(t, dnsProviderLabelOf(account.dnsProvider))}
                  </td>
                  <td className="px-4 py-3">
                    <DomainStatusPill
                      label={translateDomainLabel(t, cloudAccountScopeLabel(account.scopeType))}
                      tone={account.tenantGlobal ? 'info' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3">{account.environment ?? '—'}</td>
                  <td className="px-4 py-3">
                    <DomainStatusPill
                      label={
                        account.credentialConfigured
                          ? t('admin.domainCenter.accounts.credentialConfigured', 'Configured')
                          : t('admin.domainCenter.accounts.credentialMissing', 'Missing')
                      }
                      tone={account.credentialConfigured ? 'success' : 'danger'}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <DomainStatusPill
                      label={translateDomainLabel(t, cloudAccountStatusLabel(account))}
                      tone={cloudAccountStatusTone(account)}
                      title={account.isDefault ? t('admin.domainCenter.accounts.isDefault', 'Default for its vendor') : undefined}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <DomainIconButton
                        label={t('admin.domainCenter.accounts.actions.edit', 'Edit and rotate credential')}
                        onClick={() => setEditTarget(account)}
                      >
                        <Pencil className="h-4 w-4" />
                      </DomainIconButton>
                      <DomainIconButton
                        label={t('admin.domainCenter.accounts.actions.delete', 'Delete account')}
                        tone="danger"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(account);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </DomainIconButton>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminTableShell>

      <DomainInlineNotice
        tone="info"
        title={t('admin.domainCenter.accounts.custodyTitle', 'Credentials never leave the account center')}
        description={t(
          'admin.domainCenter.accounts.custodyDesc',
          'The secret half of an account is written once and never returned. This page shows whether a credential exists, not its value.',
        )}
      />

      {createOpen ? (
        <CloudAccountDialog
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            // The summary cards count the whole fleet, the table shows one server
            // page: a new account changes both and may sort onto the first page.
            accounts.reload();
            table.goToPage(1);
            table.reload();
          }}
        />
      ) : null}

      {editTarget ? (
        <CloudAccountEditDialog
          account={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            reloadAll();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteAccountDialog
          account={deleteTarget}
          error={deleteError}
          onClose={() => {
            setDeleteError(null);
            setDeleteTarget(null);
          }}
          onError={setDeleteError}
        />
      ) : null}
    </div>
  );
}

function AccountMetric({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone ?? 'text-slate-800 dark:text-slate-100'}`}>
        {value}
      </div>
    </div>
  );
}

function CloudAccountDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<DomainCloudAccountForm>(EMPTY_ACCOUNT_FORM);
  const [errors, setErrors] = useState<DomainFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const needsAccessKeyId = form.dnsProvider === 'ALIYUN_DNS' || form.dnsProvider === 'DNSPOD';

  const submit = async () => {
    const nextErrors = validateCloudAccountForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    setBusy(true);
    setSubmitError(null);
    setNotice(null);
    try {
      const registration = await domainCenterService.createCloudAccount(toCreateCloudAccountInput(form));
      if (registration.reused) {
        setNotice(
          t(
            'admin.domainCenter.accounts.created.reused',
            'An equivalent account already existed and was reused; its credential was left untouched.',
          ),
        );
      } else {
        setNotice(
          registration.credentialApplied
            ? t('admin.domainCenter.accounts.created.applied', 'Account created and credential stored.')
            : t('admin.domainCenter.accounts.created.created', 'Account created without a new credential.'),
        );
        onCreated();
      }
    } catch (cause) {
      setSubmitError(
        resolveProblemMessage(cause, t, t('admin.domainCenter.accounts.errors.create', 'DNS account could not be created')),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <DomainFormDialog
      wide
      busy={busy}
      onClose={onClose}
      title={t('admin.domainCenter.accounts.dialog.createTitle', 'Add DNS automation account')}
      description={t(
        'admin.domainCenter.accounts.dialog.description',
        'Pick the DNS family first: the credential fields are the vendor\'s own. Aliyun and DNSPod authenticate with a key pair; Cloudflare uses a bearer token. The secret is sent once and stored sealed.',
      )}
      footer={
        <>
          <DomainSecondaryButton onClick={onClose} disabled={busy}>
            {t('common.actions.cancel', 'Cancel')}
          </DomainSecondaryButton>
          <DomainPrimaryButton onClick={() => void submit()} disabled={busy}>
            {busy ? t('common.actions.saving', 'Saving...') : t('common.actions.create', 'Create')}
          </DomainPrimaryButton>
        </>
      }
    >
      {submitError ? <DomainInlineNotice tone="danger" title={submitError} /> : null}
      {notice ? <DomainInlineNotice tone="success" title={notice} /> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <DomainField
          required
          label={t('admin.domainCenter.accounts.fields.displayName', 'Display name')}
          error={errors.displayName ? t(errors.displayName, 'Invalid display name') : undefined}
        >
          <DomainTextInput
            autoFocus
            disabled={busy}
            value={form.displayName}
            onChange={(value) => setForm((current) => ({ ...current, displayName: value }))}
            placeholder={t('admin.domainCenter.accounts.fields.displayNamePlaceholder', 'Aliyun main')}
          />
        </DomainField>
        <DomainField
          label={t('admin.domainCenter.accounts.fields.accountCode', 'Account code')}
          hint={t('admin.domainCenter.accounts.fields.accountCodeHint', 'Optional stable code, e.g. aliyun-main')}
          error={errors.accountCode ? t(errors.accountCode, 'Invalid account code') : undefined}
        >
          <DomainTextInput
            mono
            disabled={busy}
            value={form.accountCode}
            onChange={(value) => setForm((current) => ({ ...current, accountCode: value }))}
            placeholder="aliyun-main"
          />
        </DomainField>
        <DomainField required label={t('admin.domainCenter.accounts.fields.dnsProvider', 'DNS provider')}>
          <DomainSelect
            value={form.dnsProvider}
            onChange={(value) => setForm((current) => ({ ...current, dnsProvider: value }))}
            options={[
              { value: 'ALIYUN_DNS', label: 'Aliyun DNS' },
              { value: 'DNSPOD', label: 'DNSPod' },
              { value: 'CLOUDFLARE', label: 'Cloudflare' },
            ]}
          />
        </DomainField>
        <DomainField label={t('admin.domainCenter.accounts.fields.scope', 'Scope')}>
          <DomainSelect
            value={form.scopeType}
            onChange={(value) => setForm((current) => ({ ...current, scopeType: value }))}
            options={[
              { value: 'tenant', label: t('admin.domainCenter.status.tenantScope', 'Tenant') },
              { value: 'platform', label: t('admin.domainCenter.status.platformScope', 'Platform') },
              { value: 'user', label: t('admin.domainCenter.status.userScope', 'Mine only') },
            ]}
          />
        </DomainField>
        <DomainField label={t('admin.domainCenter.accounts.fields.environment', 'Environment')}>
          <DomainSelect
            value={form.environment}
            onChange={(value) => setForm((current) => ({ ...current, environment: value }))}
            options={[
              { value: 'production', label: 'Production' },
              { value: 'sandbox', label: 'Sandbox' },
              { value: 'development', label: 'Development' },
            ]}
          />
        </DomainField>
        <DomainField
          required={needsAccessKeyId}
          label={t('admin.domainCenter.accounts.fields.accessKeyId', 'Access key id / login id')}
          hint={needsAccessKeyId
            ? t('admin.domainCenter.accounts.fields.accessKeyIdHint', 'Aliyun AccessKeyId or DNSPod LoginId')
            : t('admin.domainCenter.accounts.fields.accessKeyIdNa', 'Not used by Cloudflare (bearer token)')}
          error={errors.accessKeyId ? t(errors.accessKeyId, 'Access key id is required') : undefined}
        >
          <DomainTextInput
            mono
            disabled={busy || !needsAccessKeyId}
            value={form.accessKeyId}
            onChange={(value) => setForm((current) => ({ ...current, accessKeyId: value }))}
          />
        </DomainField>
        <DomainField
          required
          label={t('admin.domainCenter.accounts.fields.secretAccessKey', 'Secret access key / API token')}
          hint={t('admin.domainCenter.accounts.fields.secretHint', 'Write-only. Never returned after submission.')}
          error={errors.secretAccessKey ? t(errors.secretAccessKey, 'Secret is required') : undefined}
        >
          <DomainTextInput
            type="password"
            mono
            disabled={busy}
            value={form.secretAccessKey}
            onChange={(value) => setForm((current) => ({ ...current, secretAccessKey: value }))}
          />
        </DomainField>
      </div>

      <DomainCheckbox
        checked={form.isDefault}
        onChange={(checked) => setForm((current) => ({ ...current, isDefault: checked }))}
        label={t('admin.domainCenter.accounts.fields.isDefault', 'Make this the default account for its vendor')}
      />
      <div>
        <DomainCheckbox
          checked={form.confirmsCredential}
          onChange={(checked) => setForm((current) => ({ ...current, confirmsCredential: checked }))}
          label={t(
            'admin.domainCenter.accounts.fields.confirm',
            'I confirm this credential is active for the selected vendor and may edit the zones it will publish into.',
          )}
        />
        {errors.confirmsCredential ? (
          <div role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
            {t(errors.confirmsCredential, 'Please confirm the credential before saving')}
          </div>
        ) : null}
      </div>
      <DomainInlineNotice
        tone="warning"
        title={t('admin.domainCenter.accounts.scopeNotice', 'Least privilege')}
        description={t(
          'admin.domainCenter.accounts.scopeNoticeDesc',
          'Grant the credential permission to edit only the zones the platform will publish into; DNS credentials are the highest-impact secret on this surface.',
        )}
      />
    </DomainFormDialog>
  );
}

/**
 * Rotates an existing account's credential and re-applies its editable metadata.
 *
 * The account center exposes no `update` operation to this surface, so the saving
 * call is a re-registration carrying the row's identity fields. Two consequences
 * shape this dialog and are stated in the UI rather than hidden:
 *
 * * the secret is mandatory — the write path always stores the secret it is
 *   handed, so a "rename only" edit is not expressible and the operator must
 *   supply a fresh one;
 * * a `reused: false` answer means the identity fields no longer matched anything
 *   and the control plane created a new account instead of editing this one. That
 *   is reported as an error rather than as success, because the operator asked to
 *   change one account and would otherwise leave a duplicate behind.
 */
function CloudAccountEditDialog({
  account,
  onClose,
  onSaved,
}: {
  account: DomainCloudAccount;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<DomainCloudAccountEditForm>(() => ({
    displayName: account.displayName,
    dnsProvider: (account.dnsProvider ?? 'ALIYUN_DNS') as DomainCloudAccountEditForm['dnsProvider'],
    scopeType: (account.scopeType ?? 'tenant') as DomainCloudAccountEditForm['scopeType'],
    environment: (account.environment ?? 'production') as DomainCloudAccountEditForm['environment'],
    isDefault: account.isDefault,
    accessKeyId: '',
    secretAccessKey: '',
    confirmsCredential: false,
  }));
  const [errors, setErrors] = useState<DomainFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needsAccessKeyId =
    form.dnsProvider === 'ALIYUN_DNS' || form.dnsProvider === 'DNSPOD';

  const submit = async () => {
    const nextErrors = validateCloudAccountEditForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    setBusy(true);
    setSubmitError(null);
    try {
      const registration = await domainCenterService.updateCloudAccountCredential(
        toUpdateCloudAccountInput(
          { accountCode: account.accountCode, dnsProvider: form.dnsProvider },
          form,
        ),
      );
      if (!registration.reused) {
        setSubmitError(
          t(
            'admin.domainCenter.accounts.edit.createdInstead',
            'The control plane did not recognise this account from its identity fields and created a new one instead of updating it. Nothing was changed here; re-open the list and check for a duplicate account.',
          ),
        );
        return;
      }
      onSaved();
    } catch (cause) {
      setSubmitError(
        resolveProblemMessage(
          cause,
          t,
          t('admin.domainCenter.accounts.errors.edit', 'DNS account could not be updated'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <DomainFormDialog
      wide
      busy={busy}
      onClose={onClose}
      title={t('admin.domainCenter.accounts.dialog.editTitle', 'Edit DNS automation account')}
      description={t(
        'admin.domainCenter.accounts.dialog.editDescription',
        'Update the account metadata and rotate its credential. The secret is written once and never returned, so a new one must be supplied to save.',
      )}
      footer={
        <>
          <DomainSecondaryButton onClick={onClose} disabled={busy}>
            {t('common.actions.cancel', 'Cancel')}
          </DomainSecondaryButton>
          <DomainPrimaryButton onClick={() => void submit()} disabled={busy}>
            {busy ? t('common.actions.saving', 'Saving...') : t('common.actions.save', 'Save')}
          </DomainPrimaryButton>
        </>
      }
    >
      {submitError ? <DomainInlineNotice tone="danger" title={submitError} /> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <DomainField
          required
          label={t('admin.domainCenter.accounts.fields.displayName', 'Display name')}
          error={errors.displayName ? t(errors.displayName, 'Invalid display name') : undefined}
        >
          <DomainTextInput
            autoFocus
            disabled={busy}
            value={form.displayName}
            onChange={(value) => setForm((current) => ({ ...current, displayName: value }))}
          />
        </DomainField>
        <DomainField
          label={t('admin.domainCenter.accounts.fields.accountCode', 'Account code')}
          hint={t(
            'admin.domainCenter.accounts.fields.accountCodeImmutable',
            'The account is matched by its code; it cannot be changed after registration.',
          )}
        >
          <DomainTextInput
            mono
            disabled
            value={account.accountCode}
            onChange={() => undefined}
          />
        </DomainField>
        <DomainField required label={t('admin.domainCenter.accounts.fields.dnsProvider', 'DNS provider')}>
          <DomainSelect
            value={form.dnsProvider}
            onChange={() => undefined}
            disabled
            options={[
              { value: 'ALIYUN_DNS', label: 'Aliyun DNS' },
              { value: 'DNSPOD', label: 'DNSPod' },
              { value: 'CLOUDFLARE', label: 'Cloudflare' },
            ]}
          />
        </DomainField>
        <DomainField label={t('admin.domainCenter.accounts.fields.scope', 'Scope')}>
          <DomainSelect
            value={form.scopeType}
            onChange={(value) => setForm((current) => ({ ...current, scopeType: value }))}
            options={[
              { value: 'tenant', label: t('admin.domainCenter.status.tenantScope', 'Tenant') },
              { value: 'platform', label: t('admin.domainCenter.status.platformScope', 'Platform') },
              { value: 'user', label: t('admin.domainCenter.status.userScope', 'Mine only') },
            ]}
          />
        </DomainField>
        <DomainField label={t('admin.domainCenter.accounts.fields.environment', 'Environment')}>
          <DomainSelect
            value={form.environment}
            onChange={(value) => setForm((current) => ({ ...current, environment: value }))}
            options={[
              { value: 'production', label: 'Production' },
              { value: 'sandbox', label: 'Sandbox' },
              { value: 'development', label: 'Development' },
            ]}
          />
        </DomainField>
        <DomainField
          required={needsAccessKeyId}
          label={t('admin.domainCenter.accounts.fields.accessKeyId', 'Access key id / login id')}
          hint={needsAccessKeyId
            ? t('admin.domainCenter.accounts.fields.accessKeyIdHint', 'Aliyun AccessKeyId or DNSPod LoginId')
            : t('admin.domainCenter.accounts.fields.accessKeyIdNa', 'Not used by Cloudflare (bearer token)')}
          error={errors.accessKeyId ? t(errors.accessKeyId, 'Access key id is required') : undefined}
        >
          <DomainTextInput
            mono
            disabled={busy || !needsAccessKeyId}
            value={form.accessKeyId}
            onChange={(value) => setForm((current) => ({ ...current, accessKeyId: value }))}
          />
        </DomainField>
        <DomainField
          required
          label={t('admin.domainCenter.accounts.fields.secretAccessKey', 'Secret access key / API token')}
          hint={t(
            'admin.domainCenter.accounts.fields.secretRotateHint',
            'Write-only. Saving replaces the stored secret with this value.',
          )}
          error={errors.secretAccessKey ? t(errors.secretAccessKey, 'Secret is required') : undefined}
        >
          <DomainTextInput
            type="password"
            mono
            disabled={busy}
            value={form.secretAccessKey}
            onChange={(value) => setForm((current) => ({ ...current, secretAccessKey: value }))}
          />
        </DomainField>
      </div>

      <DomainCheckbox
        checked={form.isDefault}
        onChange={(checked) => setForm((current) => ({ ...current, isDefault: checked }))}
        label={t('admin.domainCenter.accounts.fields.isDefault', 'Make this the default account for its vendor')}
      />
      <div>
        <DomainCheckbox
          checked={form.confirmsCredential}
          onChange={(checked) => setForm((current) => ({ ...current, confirmsCredential: checked }))}
          label={t(
            'admin.domainCenter.accounts.fields.confirm',
            'I confirm this credential is active for the selected vendor and may edit the zones it will publish into.',
          )}
        />
        {errors.confirmsCredential ? (
          <div role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
            {t(errors.confirmsCredential, 'Please confirm the credential before saving')}
          </div>
        ) : null}
      </div>
    </DomainFormDialog>
  );
}

/**
 * Confirms removal of an account, and refuses it honestly.
 *
 * `cloudAccounts` carries no delete operation on this surface: the account center
 * is the owner of the row and the only place it can be removed, disabled, or
 * archived. The dialog therefore states the blocking fact and points at the owning
 * surface instead of issuing a request that cannot succeed.
 */
function DeleteAccountDialog({
  account,
  error,
  onClose,
  onError,
}: {
  account: DomainCloudAccount;
  error: string | null;
  onClose: () => void;
  onError: (message: string | null) => void;
}) {
  const { t } = useTranslation();

  const confirm = () => {
    onError(
      t(
        'admin.domainCenter.accounts.delete.unsupported',
        'Deleting a DNS account is not available here. The credential is owned by the provider account center and this surface exposes no delete operation, so the account must be removed, disabled, or archived there.',
      ),
    );
  };

  return (
    <ConfirmDialog
      tone="danger"
      title={t('admin.domainCenter.accounts.delete.title', 'Delete DNS account')}
      description={t(
        'admin.domainCenter.accounts.delete.description',
        'Remove {{name}} ({{code}})? Zones and certificates that pin this account stop being able to publish DNS records, and every certificate order that needs it will fail until another account is bound.',
        { name: account.displayName, code: account.accountCode },
      )}
      confirmLabel={t('common.actions.delete', 'Delete')}
      cancelLabel={t('common.actions.cancel', 'Cancel')}
      icon={<Trash2 className="h-4 w-4" />}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
