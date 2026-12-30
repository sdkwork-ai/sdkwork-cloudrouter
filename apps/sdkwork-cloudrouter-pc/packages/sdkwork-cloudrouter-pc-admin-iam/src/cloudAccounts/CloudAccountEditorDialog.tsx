import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import {
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN,
  IAM_CLOUD_ACCOUNT_ENVIRONMENTS,
  IAM_CLOUD_ACCOUNT_KNOWN_CAPABILITY_CODES,
  IAM_CLOUD_ACCOUNT_KNOWN_VENDOR_CODES,
  IAM_CLOUD_ACCOUNT_STATUS_ACTIVE,
  IAM_CLOUD_ACCOUNT_STATUS_DISABLED,
  IAM_CLOUD_ACCOUNT_TYPES,
  type IamCloudAccountCredentialField,
  type IamCloudAccountScopeLevel,
} from '@sdkwork/iam-contracts';

import {
  ADMIN_BUTTON_PRIMARY,
  ADMIN_BUTTON_SECONDARY,
  ADMIN_CONTROL_CLASS,
  ADMIN_FIELD_LABEL_CLASS,
  ADMIN_MUTED_TEXT_CLASS,
  ADMIN_SECTION_TITLE_CLASS,
} from '../components/adminSurface';
import { AdminModalShell } from '../components/AdminModalShell';

import {
  cloudAccountCapabilityLabelKey,
  cloudAccountCredentialDraftFieldValue,
  cloudAccountCredentialDraftWithField,
  cloudAccountCredentialFieldLabelKeys,
  cloudAccountCredentialKindForType,
  cloudAccountCredentialKindLabelKey,
  cloudAccountEnvironmentLabelKey,
  cloudAccountExternalAccountIdInvalidKey,
  cloudAccountExternalIdentity,
  cloudAccountRequiredCredentialFields,
  cloudAccountScopeLabelKey,
  cloudAccountStatusLabelKey,
  cloudAccountTypeLabelKey,
  cloudAccountVendorAcceptsRegion,
  cloudAccountVendorLabelKey,
  cloudAccountVendorRegions,
  isCloudAccountExternalAccountIdValid,
  type CloudAccountCredentialDraft,
  type CloudAccountDraft,
  type CloudAccountRecord,
  type CloudAccountRevealedCredential,
} from './cloudAccountModel';

/**
 * The one dialog that creates a cloud account and edits one.
 *
 * It is a separate component because the edit side is the page's largest form:
 * every mutable account field, a provider-scoped region picker, and the
 * credential group that reads the stored secret back and rotates it in place.
 * Keeping that inline in the workspace made the page's single file the only
 * place any of it could be read or tested.
 *
 * Two rules shape the credential group, and both come from the IAM contract:
 *
 * 1. Which fields exist is decided by the *identity shape* (`accountType`), not
 *    by the provider — a service account is one JSON document, a long-term key
 *    is a pair, and a managed identity has no secret here at all.
 * 2. What each field is *called* is decided by the provider and the credential
 *    kind: Tencent Cloud says `SecretId`, DNSPod says `密钥 ID` + `Token`, and the
 *    single secret box is an API token for Cloudflare but a key document for
 *    Google. An unknown provider falls back to the platform's neutral wording.
 */

export interface CloudAccountEditorDialogProps {
  busy: boolean;
  canRevealCredential: boolean;
  canWriteCredential: boolean;
  /** Credential being entered while creating the account. */
  createCredentialDraft: CloudAccountCredentialDraft;
  draft: CloudAccountDraft;
  /** The row being edited; absent while creating. */
  editing?: CloudAccountRecord;
  /** Credential being edited for the row, seeded from the reveal. */
  editCredentialDraft: CloudAccountCredentialDraft;
  formError: string;
  mode: 'create' | 'edit';
  reveal?: CloudAccountRevealedCredential;
  revealStatus: 'idle' | 'loading' | 'ready' | 'empty' | 'unavailable';
  scopeOptions: readonly IamCloudAccountScopeLevel[];
  secretsVisible: boolean;
  writeCredential: boolean;
  formatTimestamp: (value: string | undefined) => string;
  onClose: () => void;
  onCommit: () => void;
  onCreateCredentialDraftChange: (next: CloudAccountCredentialDraft) => void;
  onDraftChange: (next: CloudAccountDraft) => void;
  onEditCredentialDraftChange: (next: CloudAccountCredentialDraft) => void;
  onToggleCapability: (capabilityCode: string) => void;
  onToggleSecrets: () => void;
  onWriteCredentialChange: (next: boolean) => void;
}

export function CloudAccountEditorDialog({
  busy,
  canRevealCredential,
  canWriteCredential,
  createCredentialDraft,
  draft,
  editing,
  editCredentialDraft,
  formError,
  mode,
  reveal,
  revealStatus,
  scopeOptions,
  secretsVisible,
  writeCredential,
  formatTimestamp,
  onClose,
  onCommit,
  onCreateCredentialDraftChange,
  onDraftChange,
  onEditCredentialDraftChange,
  onToggleCapability,
  onToggleSecrets,
  onWriteCredentialChange,
}: CloudAccountEditorDialogProps) {
  const { t, i18n } = useTranslation();

  const labelFor = (key: string, fallback: string) => t(key, { defaultValue: fallback || '—' });

  const vendorLabel = (vendorCode: string) => {
    if (!vendorCode) {
      return '—';
    }
    const key = cloudAccountVendorLabelKey(vendorCode);
    return key ? labelFor(key, vendorCode) : vendorCode;
  };

  /**
   * One credential field's label, in the provider's own words.
   *
   * The first candidate key that exists wins: provider + kind + field, then
   * provider + field, then the platform's neutral wording. `i18n.exists` is what
   * lets an unknown pair fall through instead of rendering a raw key path, which
   * is the difference between "this provider has no special name for this" and a
   * label the operator cannot read.
   */
  const credentialFieldLabel = (
    vendorCode: string,
    kind: string | undefined,
    field: IamCloudAccountCredentialField,
  ) => {
    for (const key of cloudAccountCredentialFieldLabelKeys(vendorCode, kind, field)) {
      if (i18n.exists(key)) {
        return String(t(key));
      }
    }
    return labelFor(`admin.iam.cloudAccounts.credentialFields.${field}`, field);
  };

  const credentialFields = useMemo(
    () => cloudAccountRequiredCredentialFields(draft.accountType),
    [draft.accountType],
  );
  const credentialKind =
    cloudAccountCredentialKindForType(draft.accountType) ?? editCredentialDraft.credentialKind;
  const vendorCode = editing?.vendorCode ?? draft.vendorCode;
  const regionOptions = cloudAccountVendorRegions(vendorCode);
  /**
   * The provider's own account-identity vocabulary (Tencent APPID, AWS account
   * id, Google project id, ...).
   *
   * The generic label accepts anything, which is complete only for vendors
   * with no addressable identity. For the rest it hides the one fact the
   * storage plane needs: a Tencent account without its APPID cannot address
   * the bucket whose name ends in that APPID.
   */
  const externalIdentity = cloudAccountExternalIdentity(vendorCode);
  const externalAccountIdInvalid = !isCloudAccountExternalAccountIdValid(
    vendorCode,
    draft.externalAccountId,
  );
  const externalAccountIdError = externalAccountIdInvalid
    ? t(
        cloudAccountExternalAccountIdInvalidKey(vendorCode)
          ?? 'admin.iam.cloudAccounts.form.invalidExternalAccountId',
        { defaultValue: 'The account identity does not match the shape this provider uses.' },
      )
    : '';

  const credentialDraft = mode === 'create' ? createCredentialDraft : editCredentialDraft;
  const setCredentialDraft =
    mode === 'create' ? onCreateCredentialDraftChange : onEditCredentialDraftChange;

  return (
    <AdminModalShell
      heightClass="h-[88vh]"
      labelledBy="cloud-account-editor-title"
      onClose={onClose}
      widthClass="w-[70vw] max-w-[70vw]"
    >
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold" id="cloud-account-editor-title">
            {mode === 'edit'
              ? t('admin.iam.cloudAccounts.form.editTitle', 'Edit cloud account')
              : t('admin.iam.cloudAccounts.form.createTitle', 'New cloud account')}
          </h2>
          {mode === 'edit' && editing ? (
            <p className={`mt-1 text-xs ${ADMIN_MUTED_TEXT_CLASS}`}>
              {vendorLabel(editing.vendorCode)}
              {' · '}
              <span className="font-mono">{editing.accountCode}</span>
              {' · '}
              {labelFor(cloudAccountScopeLabelKey(editing.scopeType), editing.scopeType)}
            </p>
          ) : null}
        </div>
        {mode === 'edit' && canRevealCredential && credentialFields.length > 0 ? (
          <button className={ADMIN_BUTTON_SECONDARY} onClick={onToggleSecrets} type="button">
            {secretsVisible
              ? t('admin.iam.cloudAccounts.reveal.hide', 'Hide keys')
              : t('admin.iam.cloudAccounts.reveal.show', 'Show keys')}
          </button>
        ) : null}
      </div>

      <form
        className="mt-4 flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          onCommit();
        }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-4">
              {mode === 'create' ? (
                <div className="grid items-start gap-4 sm:grid-cols-2">
                  <label className="admin-field">
                    <span className={ADMIN_FIELD_LABEL_CLASS}>
                      {t('admin.iam.cloudAccounts.form.vendor', 'Provider')} *
                    </span>
                    <select
                      autoFocus
                      className={ADMIN_CONTROL_CLASS}
                      onChange={(event) => {
                        const nextVendor = event.target.value;
                        onDraftChange({
                          ...draft,
                          vendorCode: nextVendor,
                          // A region typed for one provider is wrong for another;
                          // a shared code (or an empty field) survives.
                          regionCode: cloudAccountVendorAcceptsRegion(nextVendor, draft.regionCode)
                            ? draft.regionCode
                            : '',
                        });
                      }}
                      value={draft.vendorCode}
                    >
                      {IAM_CLOUD_ACCOUNT_KNOWN_VENDOR_CODES.map((code) => (
                        <option key={code} value={code}>
                          {vendorLabel(code)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-field">
                    <span className={ADMIN_FIELD_LABEL_CLASS}>
                      {t('admin.iam.cloudAccounts.form.scope', 'Ownership level')} *
                    </span>
                    <select
                      className={ADMIN_CONTROL_CLASS}
                      onChange={(event) => {
                        onDraftChange({
                          ...draft,
                          scopeType: event.target.value as CloudAccountDraft['scopeType'],
                        });
                      }}
                      value={draft.scopeType}
                    >
                      {scopeOptions.map((scope) => (
                        <option key={scope} value={scope}>
                          {labelFor(cloudAccountScopeLabelKey(scope), scope)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-field">
                    <span className={ADMIN_FIELD_LABEL_CLASS}>
                      {t('admin.iam.cloudAccounts.form.accountCode', 'Account code')} *
                    </span>
                    <input
                      className={ADMIN_CONTROL_CLASS}
                      maxLength={64}
                      onChange={(event) => {
                        onDraftChange({ ...draft, accountCode: event.target.value.toLowerCase() });
                      }}
                      value={draft.accountCode}
                    />
                    <span className={`text-[11px] leading-4 ${ADMIN_MUTED_TEXT_CLASS}`}>
                      {t(
                        'admin.iam.cloudAccounts.form.accountCodeHint',
                        'Lowercase letters, digits, dot, hyphen, or underscore; 2-64 characters.',
                      )}
                    </span>
                  </label>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 px-3 py-2 dark:border-white/10">
                  <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                    <div className="flex items-baseline gap-1">
                      <dt className={ADMIN_MUTED_TEXT_CLASS}>
                        {t('admin.iam.cloudAccounts.form.vendor', 'Provider')}
                      </dt>
                      <dd>{vendorLabel(editing?.vendorCode ?? draft.vendorCode)}</dd>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <dt className={ADMIN_MUTED_TEXT_CLASS}>
                        {t('admin.iam.cloudAccounts.form.accountCode', 'Account code')}
                      </dt>
                      <dd className="font-mono">{draft.accountCode}</dd>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <dt className={ADMIN_MUTED_TEXT_CLASS}>
                        {t('admin.iam.cloudAccounts.form.scope', 'Ownership level')}
                      </dt>
                      <dd>{labelFor(cloudAccountScopeLabelKey(draft.scopeType), draft.scopeType)}</dd>
                    </div>
                  </dl>
                  <p className={`mt-1 text-[11px] leading-4 ${ADMIN_MUTED_TEXT_CLASS}`}>
                    {t(
                      'admin.iam.cloudAccounts.form.identityImmutable',
                      'The provider, the account code, and the ownership level cannot be changed after creation.',
                    )}
                  </p>
                </div>
              )}

              <div className="grid items-start gap-4 sm:grid-cols-2">
                <label className="admin-field">
                  <span className={ADMIN_FIELD_LABEL_CLASS}>
                    {t('admin.iam.cloudAccounts.form.displayName', 'Display name')} *
                  </span>
                  <input
                    autoFocus={mode === 'edit'}
                    className={ADMIN_CONTROL_CLASS}
                    maxLength={128}
                    onChange={(event) => onDraftChange({ ...draft, displayName: event.target.value })}
                    value={draft.displayName}
                  />
                </label>
                <label className="admin-field">
                  <span className={ADMIN_FIELD_LABEL_CLASS}>
                    {t('admin.iam.cloudAccounts.form.accountType', 'Identity shape')}
                  </span>
                  <select
                    className={ADMIN_CONTROL_CLASS}
                    onChange={(event) => {
                      onDraftChange({ ...draft, accountType: event.target.value });
                    }}
                    value={draft.accountType}
                  >
                    {withCurrentValue(IAM_CLOUD_ACCOUNT_TYPES, draft.accountType).map((type) => (
                      <option key={type} value={type}>
                        {labelFor(cloudAccountTypeLabelKey(type), type)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-field">
                  <span className={ADMIN_FIELD_LABEL_CLASS}>
                    {t('admin.iam.cloudAccounts.form.environment', 'Environment')}
                  </span>
                  <select
                    className={ADMIN_CONTROL_CLASS}
                    onChange={(event) => onDraftChange({ ...draft, environment: event.target.value })}
                    value={draft.environment}
                  >
                    {withCurrentValue(IAM_CLOUD_ACCOUNT_ENVIRONMENTS, draft.environment).map((environment) => (
                      <option key={environment} value={environment}>
                        {labelFor(cloudAccountEnvironmentLabelKey(environment), environment)}
                      </option>
                    ))}
                  </select>
                </label>
                {mode === 'edit' ? (
                  <label className="admin-field">
                    <span className={ADMIN_FIELD_LABEL_CLASS}>
                      {t('admin.iam.cloudAccounts.form.status', 'Status')}
                    </span>
                    <select
                      className={ADMIN_CONTROL_CLASS}
                      onChange={(event) => onDraftChange({ ...draft, status: event.target.value })}
                      value={draft.status}
                    >
                      {withCurrentValue(
                        [IAM_CLOUD_ACCOUNT_STATUS_ACTIVE, IAM_CLOUD_ACCOUNT_STATUS_DISABLED],
                        draft.status,
                      ).map((status) => (
                          <option key={status} value={status}>
                            {labelFor(cloudAccountStatusLabelKey(status), status)}
                          </option>
                        ))}
                    </select>
                  </label>
                ) : null}
                <label className="admin-field">
                  <span className={ADMIN_FIELD_LABEL_CLASS}>
                    {t('admin.iam.cloudAccounts.form.region', 'Region (optional)')}
                  </span>
                  <input
                    className={ADMIN_CONTROL_CLASS}
                    list={regionOptions.length > 0 ? 'cloud-account-region-options' : undefined}
                    onChange={(event) => onDraftChange({ ...draft, regionCode: event.target.value })}
                    placeholder={regionOptions[0] ?? ''}
                    value={draft.regionCode}
                  />
                  {mode === 'edit' && editing?.regionCode && draft.regionCode.trim().length === 0 ? (
                    <span className="text-[11px] leading-4 text-amber-600 dark:text-amber-400">
                      {t(
                        'admin.iam.cloudAccounts.form.cannotClear',
                        'The account route reads a blank value as "not provided", so the stored value stays. Type the replacement instead of clearing this box.',
                      )}
                    </span>
                  ) : null}
                  <span className={`text-[11px] leading-4 ${ADMIN_MUTED_TEXT_CLASS}`}>
                    {regionOptions.length > 0
                      ? t(
                          'admin.iam.cloudAccounts.form.regionHint',
                          'Pick one of this provider\'s regions, or type any other code.',
                        )
                      : t(
                          'admin.iam.cloudAccounts.form.regionFreeText',
                          'This provider has no region vocabulary; the value is a free-text note.',
                        )}
                  </span>
                </label>
                <label className="admin-field">
                  <span className={ADMIN_FIELD_LABEL_CLASS}>
                    {externalIdentity
                      ? t(externalIdentity.labelKey, {
                          defaultValue: t(
                            'admin.iam.cloudAccounts.form.externalAccountId',
                            'Provider account ID (optional)',
                          ),
                        })
                      : t('admin.iam.cloudAccounts.form.externalAccountId', 'Provider account ID (optional)')}
                  </span>
                  <input
                    aria-invalid={externalAccountIdInvalid || undefined}
                    className={ADMIN_CONTROL_CLASS}
                    onChange={(event) =>
                      onDraftChange({ ...draft, externalAccountId: event.target.value })
                    }
                    placeholder={
                      externalIdentity
                        ? t(externalIdentity.placeholderKey, { defaultValue: '' })
                        : ''
                    }
                    value={draft.externalAccountId}
                  />
                  {externalIdentity ? (
                    <span className={`text-[11px] leading-4 ${ADMIN_MUTED_TEXT_CLASS}`}>
                      {t(externalIdentity.hintKey, { defaultValue: '' })}
                    </span>
                  ) : null}
                  {externalAccountIdError ? (
                    <span className="text-[11px] leading-4 text-red-500">
                      {externalAccountIdError}
                    </span>
                  ) : null}
                  {mode === 'edit'
                  && editing?.externalAccountId
                  && draft.externalAccountId.trim().length === 0 ? (
                    <span className="text-[11px] leading-4 text-amber-600 dark:text-amber-400">
                      {t(
                        'admin.iam.cloudAccounts.form.cannotClear',
                        'The account route reads a blank value as "not provided", so the stored value stays. Type the replacement instead of clearing this box.',
                      )}
                    </span>
                  ) : null}
                </label>
              </div>

              <fieldset>
                <legend className={ADMIN_FIELD_LABEL_CLASS}>
                  {t('admin.iam.cloudAccounts.form.capabilities', 'Capabilities (optional)')}
                </legend>
                <div className="mt-1 grid gap-1 sm:grid-cols-2">
                  {IAM_CLOUD_ACCOUNT_KNOWN_CAPABILITY_CODES.map((code) => (
                    <label className="flex items-center gap-2 text-sm" key={code}>
                      <input
                        checked={draft.capabilityCodes.includes(code)}
                        onChange={() => onToggleCapability(code)}
                        type="checkbox"
                      />
                      <span>{labelFor(cloudAccountCapabilityLabelKey(code), code)}</span>
                    </label>
                  ))}
                </div>
                <p className={`mt-1 text-[11px] leading-4 ${ADMIN_MUTED_TEXT_CLASS}`}>
                  {t(
                    'admin.iam.cloudAccounts.form.capabilitiesHint',
                    'Leave every capability unchecked to let the account serve every capability of its provider.',
                  )}
                </p>
              </fieldset>

              <label className="flex items-center gap-2 text-sm">
                <input
                  checked={draft.isDefault}
                  disabled={mode === 'edit' && editing?.isDefault === true}
                  onChange={(event) => onDraftChange({ ...draft, isDefault: event.target.checked })}
                  type="checkbox"
                />
                <span>
                  {mode === 'edit' && editing?.isDefault
                    ? t(
                        'admin.iam.cloudAccounts.form.isDefaultCurrent',
                        'This account is already the default for its provider and ownership level.',
                      )
                    : t(
                        'admin.iam.cloudAccounts.form.isDefault',
                        'Make it the default for this provider',
                      )}
                </span>
              </label>
            </div>

            <div className="min-w-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className={ADMIN_SECTION_TITLE_CLASS}>
                  {t('admin.iam.cloudAccounts.form.credentialSection', 'Credential')}
                </h3>
                {editing?.credentialConfigured ? (
                  <span className="admin-badge admin-badge--success">
                    {t('admin.iam.cloudAccounts.credentialConfigured', 'Configured')}
                  </span>
                ) : null}
              </div>

              {credentialFields.length === 0 ? (
                <div className="space-y-1">
                  <p className={`text-xs leading-5 ${ADMIN_MUTED_TEXT_CLASS}`}>
                    {t(
                      'admin.iam.cloudAccounts.credentialSecretless',
                      'This identity shape resolves out of band on the provider side; no secret is stored here.',
                    )}
                  </p>
                  {editing?.credentialConfigured ? (
                    <p className="text-[11px] leading-4 text-amber-600 dark:text-amber-400">
                      {t(
                        'admin.iam.cloudAccounts.credentialKeptOnShapeChange',
                        'The credential already stored for this account is left exactly as it is: this form never revokes one.',
                      )}
                    </p>
                  ) : null}
                </div>
              ) : !canWriteCredential && mode === 'edit' ? (
                <p className={`text-xs leading-5 ${ADMIN_MUTED_TEXT_CLASS}`}>
                  {t(
                    'admin.iam.cloudAccounts.credentials.forbidden',
                    'Your role can manage the account but cannot read its credential slots.',
                  )}
                </p>
              ) : (
                <>
                  {mode === 'edit' ? (
                    <p className={`text-xs leading-5 ${ADMIN_MUTED_TEXT_CLASS}`}>
                      {revealStatus === 'loading'
                        ? t(
                            'admin.iam.cloudAccounts.reveal.loading',
                            'Reading the stored credential…',
                          )
                        : revealStatus === 'unavailable'
                          ? t(
                              'admin.iam.cloudAccounts.reveal.unavailable',
                              'The stored credential could not be read back (iam.provider_credentials.reveal is required). The fields below start empty; type a replacement and save to rotate it.',
                            )
                          : revealStatus === 'empty'
                            ? t(
                                'admin.iam.cloudAccounts.reveal.empty',
                                'This account has no active credential yet. Fill the fields below and save to write one.',
                              )
                            : reveal?.configured
                              ? t(
                                  'admin.iam.cloudAccounts.reveal.ready',
                                  'The stored credential is filled in below (version {{version}}). Changing any field and saving rotates it.',
                                  { version: reveal.credentialVersion ?? '—' },
                                )
                              : t(
                                  'admin.iam.cloudAccounts.credentialHint',
                                  'IAM seals credentials with AES-256-GCM; after a write only the masked label and fingerprint are readable.',
                                )}
                    </p>
                  ) : (
                    <p className={`text-xs leading-5 ${ADMIN_MUTED_TEXT_CLASS}`}>
                      {t(
                        'admin.iam.cloudAccounts.credentialHint',
                        'IAM seals credentials with AES-256-GCM; after a write only the masked label and fingerprint are readable.',
                      )}
                    </p>
                  )}

                  {mode === 'edit' && reveal?.configured ? (
                    <div className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
                      <div className="flex flex-wrap gap-x-6 gap-y-1">
                        <span>
                          <span className={ADMIN_MUTED_TEXT_CLASS}>
                            {t('admin.iam.cloudAccounts.credentialColumns.kind', 'Kind')}
                          </span>{' '}
                          {labelFor(
                            cloudAccountCredentialKindLabelKey(reveal.credentialKind ?? credentialKind),
                            reveal.credentialKind ?? credentialKind,
                          )}
                        </span>
                        <span>
                          <span className={ADMIN_MUTED_TEXT_CLASS}>
                            {t('admin.iam.cloudAccounts.credentialName', 'Credential name')}
                          </span>{' '}
                          {reveal.credentialName ?? '—'}
                        </span>
                        <span>
                          <span className={ADMIN_MUTED_TEXT_CLASS}>
                            {t('admin.iam.cloudAccounts.credentialColumns.expiresAt', 'Expires')}
                          </span>{' '}
                          {formatTimestamp(reveal.expiresAt)}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {mode === 'create' ? (
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        checked={writeCredential}
                        onChange={(event) => onWriteCredentialChange(event.target.checked)}
                        type="checkbox"
                      />
                      <span>
                        {t('admin.iam.cloudAccounts.form.writeCredential', 'Write the credential now')}
                      </span>
                    </label>
                  ) : null}

                  {mode === 'create' && !writeCredential ? null : (
                    <div className="grid items-start gap-3" data-cloud-account-credential-fields>
                      {credentialFields.map((field) => (
                        <CredentialFieldInput
                          field={field}
                          key={field}
                          label={credentialFieldLabel(vendorCode, credentialKind, field)}
                          onChange={(value) =>
                            setCredentialDraft(
                              cloudAccountCredentialDraftWithField(credentialDraft, field, value),
                            )
                          }
                          onToggleVisibility={onToggleSecrets}
                          value={cloudAccountCredentialDraftFieldValue(credentialDraft, field)}
                          visible={secretsVisible}
                          wide={
                            field === IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT
                            || field === IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN
                          }
                        />
                      ))}
                    </div>
                  )}

                  {mode === 'create' && !writeCredential ? null : (
                    <label className="admin-field">
                      <span className={ADMIN_FIELD_LABEL_CLASS}>
                        {t('admin.iam.cloudAccounts.credentialExpiresAt', 'Expires at (optional)')}
                      </span>
                      <input
                        className={ADMIN_CONTROL_CLASS}
                        onChange={(event) =>
                          setCredentialDraft({ ...credentialDraft, expiresAt: event.target.value })
                        }
                        type="datetime-local"
                        value={credentialDraft.expiresAt}
                      />
                    </label>
                  )}

                  {secretsVisible ? (
                    <p className="text-[11px] leading-4 text-amber-600 dark:text-amber-400">
                      {t(
                        'admin.iam.cloudAccounts.reveal.plaintextNotice',
                        'Plaintext is shown in this dialog only; closing it clears the values.',
                      )}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>

        {formError ? (
          <p className="mt-2 shrink-0 text-xs text-red-600 dark:text-red-400" role="alert">
            {formError}
          </p>
        ) : null}

        <div className="mt-3 flex shrink-0 justify-end gap-2 border-t border-slate-200 pt-3 dark:border-white/10">
          <button className={ADMIN_BUTTON_SECONDARY} disabled={busy} onClick={onClose} type="button">
            {t('admin.iam.cloudAccounts.cancel', 'Cancel')}
          </button>
          <button className={ADMIN_BUTTON_PRIMARY} disabled={busy} type="submit">
            {mode === 'edit'
              ? t('admin.iam.cloudAccounts.form.saveChanges', 'Save changes')
              : t('admin.iam.cloudAccounts.create', 'New account')}
          </button>
        </div>
      </form>
      {regionOptions.length > 0 ? (
        <datalist id="cloud-account-region-options">
          {regionOptions.map((region) => (
            <option key={region} value={region} />
          ))}
        </datalist>
      ) : null}
    </AdminModalShell>
  );
}

/**
 * One credential field.
 *
 * The key id is an identifier and stays readable; every other field is a secret
 * and renders as a password input with its own visibility switch, so the
 * operator can read back exactly the value they are about to replace without
 * leaving the whole set in clear text on screen.
 *
 * A single-secret field (`secret_text`) holds a whole key document for a service
 * account, so once it is visible it becomes a textarea rather than a one-line
 * input that truncates the JSON: the operator has to be able to read the
 * document they are about to replace. The session token and the single secret
 * also take the full row, because both are long opaque values.
 */
/**
 * A select's options, plus the value the row actually carries when this build
 * does not know it.
 *
 * `accountType` / `environment` / `status` arrive from the server, and a row may
 * name a value written by a newer build (for example `custom_legacy`). A
 * `<select>` whose value matches no option renders the first one, so saving the
 * form would PATCH a field the operator never touched. Listing the current value
 * — labelled with its raw code, because there is no translation for it — keeps
 * the form showing what is stored.
 */
function withCurrentValue(options: readonly string[], current: string): readonly string[] {
  const trimmed = current.trim();
  return trimmed.length > 0 && !options.includes(trimmed) ? [trimmed, ...options] : options;
}

export function CredentialFieldInput({
  field,
  label,
  onChange,
  onToggleVisibility,
  value,
  wide,
  visible,
}: {
  field: IamCloudAccountCredentialField;
  label: string;
  onChange: (value: string) => void;
  onToggleVisibility: () => void;
  value: string;
  wide?: boolean;
  visible: boolean;
}) {
  const { t } = useTranslation();
  const spanClass = wide ? 'sm:col-span-2' : '';
  if (field === IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID) {
    return (
      <label className={`admin-field ${spanClass}`}>
        <span className={ADMIN_FIELD_LABEL_CLASS}>{label}</span>
        <input
          autoComplete="off"
          className={ADMIN_CONTROL_CLASS}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
          value={value}
        />
      </label>
    );
  }
  const isKeyDocument = field === IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT;
  return (
    <label className={`admin-field ${spanClass}`}>
      <span className={ADMIN_FIELD_LABEL_CLASS}>{label}</span>
      <span className="relative block">
        {isKeyDocument && visible ? (
          <textarea
            autoComplete="off"
            className="admin-control font-mono text-xs"
            onChange={(event) => onChange(event.target.value)}
            rows={4}
            spellCheck={false}
            value={value}
          />
        ) : (
          <input
            autoComplete="off"
            className={`${ADMIN_CONTROL_CLASS} pr-10`}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            type={visible ? 'text' : 'password'}
            value={value}
          />
        )}
        <button
          aria-label={
            visible
              ? t('admin.iam.cloudAccounts.reveal.hideField', 'Hide this value')
              : t('admin.iam.cloudAccounts.reveal.showField', 'Show this value')
          }
          className={
            isKeyDocument && visible
              ? 'absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-r-lg text-[var(--admin-surface-text-muted)] hover:text-[var(--admin-surface-text)]'
              : 'absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-[var(--admin-surface-text-muted)] hover:text-[var(--admin-surface-text)]'
          }
          onClick={(event) => {
            event.preventDefault();
            onToggleVisibility();
          }}
          type="button"
        >
          {visible ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </span>
    </label>
  );
}
