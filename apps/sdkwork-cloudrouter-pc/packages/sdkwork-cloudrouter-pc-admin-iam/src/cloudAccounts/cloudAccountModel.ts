import {
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_SECRET,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_KIND_ACCESS_KEY_PAIR,
  IAM_CLOUD_ACCOUNT_CREDENTIAL_KINDS,
  IAM_CLOUD_ACCOUNT_KNOWN_VENDOR_CODES,
  IAM_CLOUD_ACCOUNT_SCOPE_LEVELS,
  IAM_CLOUD_ACCOUNT_STATUS_ACTIVE,
  extractSdkWorkListItems,
  extractSdkWorkListPage,
  iamCloudAccountCredentialFields,
  iamCloudAccountCredentialKindFields,
  iamCloudAccountTypeCredentialKind,
  iamCloudAccountVendorAcceptsRegion,
  listIamCloudAccountVendorRegions,
  resolveIamCloudAccountManageableScopeLevels,
  type IamCloudAccountCredentialField,
  type IamCloudAccountScopeLevel,
  type SdkWorkPageInfo,
} from '@sdkwork/iam-contracts';

/**
 * Cloud account (IAM provider account center) view model.
 *
 * The Cloud Router admin does not own the cloud account center: the platform
 * IAM service publishes it at `/backend/v3/api/iam/provider_accounts` and holds
 * the encrypted credential envelopes. This module is the thin projection the
 * admin page needs — it parses the route's camelCase projections, derives the
 * create/update/credential request bodies, and answers the label keys a
 * localized table renders. It performs no I/O, so it stays unit-testable
 * without a browser or a backend.
 *
 * Field names follow `crates/sdkwork-routes-iam-backend-api/src/provider_accounts.rs`
 * (`account_to_json` / `credential_to_json`). Neither projection carries secret
 * bytes: `credentialConfigured` / `credentialCount` and the credential's
 * `maskedLabel` / `secretFingerprint` are the only credential facts a listing
 * exposes.
 */

export interface CloudAccountRecord {
  id: string;
  uuid?: string;
  tenantId?: string;
  organizationId?: string;
  scopeType: string;
  ownerUserId?: string;
  vendorCode: string;
  accountCode: string;
  displayName: string;
  accountType?: string;
  environment?: string;
  externalAccountId?: string;
  capabilityCodes: readonly string[];
  regionCode?: string;
  isDefault: boolean;
  status?: string;
  version?: string;
  credentialConfigured: boolean;
  credentialCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CloudAccountCredentialRecord {
  id: string;
  providerAccountId: string;
  credentialKind?: string;
  credentialName?: string;
  maskedLabel?: string;
  secretFingerprint?: string;
  status?: string;
  expiresAt?: string;
  lastRotatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CloudAccountPage {
  items: CloudAccountRecord[];
  pageInfo?: SdkWorkPageInfo;
  total: number;
}

export interface CloudAccountDraft {
  vendorCode: string;
  accountCode: string;
  displayName: string;
  scopeType: IamCloudAccountScopeLevel;
  accountType: string;
  environment: string;
  regionCode: string;
  externalAccountId: string;
  capabilityCodes: readonly string[];
  isDefault: boolean;
  /**
   * `active` / `disabled`, edited through `PATCH { status }`.
   *
   * `deleted` is a state the server owns and no form may write: the delete
   * command is the only way in, and a select that offered it would let a form
   * pretend a row is gone while the listing still returns it.
   */
  status: string;
}

export interface CloudAccountCredentialDraft {
  credentialKind: string;
  credentialName: string;
  accessKeyId: string;
  secretAccessKey: string;
  secretText: string;
  sessionToken: string;
  expiresAt: string;
}

/**
 * The plaintext read-back of one account's active credential.
 *
 * This is the projection `GET …/credentials/reveal` answers, and it is the one
 * response on the IAM surface that carries secret bytes. It exists because an
 * edit form that cannot show what is stored is a blind rotation: an operator who
 * has to correct a key has to see it.
 *
 * `configured: false` is a state, not an error — the account simply has no
 * active credential yet, and the form seeds empty fields from it. A refusal
 * (missing `iam.provider_credentials.reveal`, no visibility, a transport error)
 * is reported by the caller as unavailable rather than folded into this shape.
 */
export interface CloudAccountRevealedCredential {
  configured: boolean;
  providerAccountId?: string;
  credentialId?: string;
  credentialName?: string;
  credentialKind?: string;
  credentialVersion?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  secretText?: string;
  expiresAt?: string;
}

export type CloudAccountDraftField = 'vendorCode' | 'accountCode' | 'displayName';

/** Mirror of `validate_vendor_code` in the IAM provider account service. */
export const CLOUD_ACCOUNT_VENDOR_CODE_PATTERN = /^[a-z][a-z0-9_]{1,31}$/;
/** Mirror of `validate_account_code` in the IAM provider account service. */
export const CLOUD_ACCOUNT_CODE_PATTERN = /^[a-z0-9][a-z0-9_.-]{1,63}$/;

const KNOWN_VENDOR_CODES: ReadonlySet<string> = new Set<string>(IAM_CLOUD_ACCOUNT_KNOWN_VENDOR_CODES);
const KNOWN_CREDENTIAL_KINDS: ReadonlySet<string> = new Set<string>(IAM_CLOUD_ACCOUNT_CREDENTIAL_KINDS);
const DEFAULT_CREDENTIAL_KIND = 'access_key_pair';
const DEFAULT_CREDENTIAL_NAME = 'default';

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function asText(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return '';
}

function asOptionalText(value: unknown): string | undefined {
  const text = asText(value);
  return text.length > 0 ? text : undefined;
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((entry) => asText(entry))
    .filter((entry) => entry.length > 0);
}

function asCount(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(asText(value));
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}

function normalizeCode(value: string): string {
  return value.trim().toLowerCase();
}

/** Parse one row of the provider-account listing projection. */
export function toCloudAccountRecord(value: unknown): CloudAccountRecord | undefined {
  const row = asRecord(value);
  const id = asText(row.id);
  if (!id) {
    return undefined;
  }
  return {
    id,
    uuid: asOptionalText(row.uuid),
    tenantId: asOptionalText(row.tenantId),
    organizationId: asOptionalText(row.organizationId),
    scopeType: asText(row.scopeType),
    ownerUserId: asOptionalText(row.ownerUserId),
    vendorCode: asText(row.vendorCode),
    accountCode: asText(row.accountCode),
    displayName: asText(row.displayName),
    accountType: asOptionalText(row.accountType),
    environment: asOptionalText(row.environment),
    externalAccountId: asOptionalText(row.externalAccountId),
    capabilityCodes: asStringList(row.capabilityCodes),
    regionCode: asOptionalText(row.regionCode),
    isDefault: asBoolean(row.isDefault),
    status: asOptionalText(row.status),
    version: asOptionalText(row.version),
    credentialConfigured: asBoolean(row.credentialConfigured),
    credentialCount: asCount(row.credentialCount),
    createdAt: asOptionalText(row.createdAt),
    updatedAt: asOptionalText(row.updatedAt),
  };
}

/** Parse one row of the credential listing projection (never carries secrets). */
export function toCloudAccountCredentialRecord(
  value: unknown,
): CloudAccountCredentialRecord | undefined {
  const row = asRecord(value);
  const id = asText(row.id);
  if (!id) {
    return undefined;
  }
  return {
    id,
    providerAccountId: asText(row.providerAccountId),
    credentialKind: asOptionalText(row.credentialKind),
    credentialName: asOptionalText(row.credentialName),
    maskedLabel: asOptionalText(row.maskedLabel),
    secretFingerprint: asOptionalText(row.secretFingerprint),
    status: asOptionalText(row.status),
    expiresAt: asOptionalText(row.expiresAt),
    lastRotatedAt: asOptionalText(row.lastRotatedAt),
    createdAt: asOptionalText(row.createdAt),
    updatedAt: asOptionalText(row.updatedAt),
  };
}

function readTotal(pageInfo: SdkWorkPageInfo | undefined, fallback: number): number {
  if (pageInfo === undefined) {
    return fallback;
  }
  const parsed = Number(pageInfo.totalItems);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

/**
 * Parse the reveal projection.
 *
 * `configured: false` is the account-has-no-credential state and keeps only the
 * account id. Any other payload without a readable `providerAccountId` is
 * unreadable and answered as `undefined`, so the form never seeds itself from a
 * response it does not understand and mistakes a half-parsed secret for the
 * stored one.
 */
export function toCloudAccountRevealedCredential(
  value: unknown,
): CloudAccountRevealedCredential | undefined {
  const row = asRecord(value);
  const configured = asBoolean(row.configured);
  if (!configured) {
    const providerAccountId = asOptionalText(row.providerAccountId);
    return providerAccountId === undefined
      ? { configured: false }
      : { configured: false, providerAccountId };
  }
  const providerAccountId = asOptionalText(row.providerAccountId);
  if (providerAccountId === undefined) {
    return undefined;
  }
  return {
    configured: true,
    providerAccountId,
    credentialId: asOptionalText(row.credentialId),
    credentialName: asOptionalText(row.credentialName),
    credentialKind: asOptionalText(row.credentialKind),
    credentialVersion: asOptionalText(row.credentialVersion),
    accessKeyId: asOptionalText(row.accessKeyId),
    secretAccessKey: asOptionalText(row.secretAccessKey),
    sessionToken: asOptionalText(row.sessionToken),
    secretText: asOptionalText(row.secretText),
    expiresAt: asOptionalText(row.expiresAt),
  };
}

/** Parse a list response (`{ items, pageInfo }`) into the page view model. */
export function parseCloudAccountPage(value: unknown): CloudAccountPage {
  const page = extractSdkWorkListPage<unknown>(value);
  const items = page.items
    .map(toCloudAccountRecord)
    .filter((item): item is CloudAccountRecord => item !== undefined);
  return {
    items,
    ...(page.pageInfo !== undefined ? { pageInfo: page.pageInfo } : {}),
    total: readTotal(page.pageInfo, items.length),
  };
}

/** Parse a credential list response; the route answers `{ items }` without page info. */
export function parseCloudAccountCredentials(value: unknown): CloudAccountCredentialRecord[] {
  return extractSdkWorkListItems<unknown>(value)
    .map(toCloudAccountCredentialRecord)
    .filter((item): item is CloudAccountCredentialRecord => item !== undefined);
}

/**
 * The ownership levels the signed-in operator may act on.
 *
 * Delegated to the IAM contract so the page never restates the server's two
 * gates (`manage_shared` widens to organization/tenant; the platform tenant is
 * the only one that may publish a globally resolvable default).
 */
export function readableCloudAccountScopeLevels(
  permissionScope: readonly string[],
  tenantId?: string,
): readonly IamCloudAccountScopeLevel[] {
  return resolveIamCloudAccountManageableScopeLevels(permissionScope, {
    surface: 'admin',
    ...(tenantId !== undefined && tenantId.trim().length > 0 ? { tenantId } : {}),
  });
}

/** Known providers are the ones the IAM picker publishes; unknown codes still render. */
export function cloudAccountVendorLabelKey(vendorCode: string): string | undefined {
  const code = normalizeCode(vendorCode);
  return KNOWN_VENDOR_CODES.has(code) ? `admin.iam.cloudAccounts.vendors.${code}` : undefined;
}

export function cloudAccountScopeLabelKey(scopeType: string): string {
  return `admin.iam.cloudAccounts.scopes.${normalizeCode(scopeType) || 'user'}`;
}

export function cloudAccountStatusLabelKey(status: string): string {
  return `admin.iam.cloudAccounts.statuses.${normalizeCode(status) || 'active'}`;
}

export function cloudAccountTypeLabelKey(accountType: string): string {
  return `admin.iam.cloudAccounts.accountTypes.${normalizeCode(accountType) || 'long_term_key'}`;
}

export function cloudAccountEnvironmentLabelKey(environment: string): string {
  return `admin.iam.cloudAccounts.environments.${normalizeCode(environment) || 'production'}`;
}

export function cloudAccountCapabilityLabelKey(capabilityCode: string): string {
  return `admin.iam.cloudAccounts.capabilities.${normalizeCode(capabilityCode)}`;
}

export function cloudAccountCredentialKindLabelKey(kind: string): string {
  return `admin.iam.cloudAccounts.credentialKinds.${normalizeCode(kind) || DEFAULT_CREDENTIAL_KIND}`;
}

export function cloudAccountCredentialStatusLabelKey(status: string): string {
  return `admin.iam.cloudAccounts.credentialStatuses.${normalizeCode(status) || 'active'}`;
}

export function cloudAccountCredentialFieldLabelKey(field: IamCloudAccountCredentialField): string {
  return `admin.iam.cloudAccounts.credentialFields.${field}`;
}

/** Credential kind an identity shape is entered with, if it stores a secret here. */
export function cloudAccountCredentialKindForType(accountType: string): string | undefined {
  return iamCloudAccountTypeCredentialKind(normalizeCode(accountType));
}

/** Credential fields a draft of this identity shape must collect. */
export function cloudAccountRequiredCredentialFields(
  accountType: string,
): readonly IamCloudAccountCredentialField[] {
  return iamCloudAccountCredentialFields(normalizeCode(accountType));
}

/** Credential fields a chosen credential kind collects when kind is chosen directly. */
export function cloudAccountCredentialKindFields(
  kind: string,
): readonly IamCloudAccountCredentialField[] {
  return iamCloudAccountCredentialKindFields(normalizeCode(kind));
}

/**
 * Candidate i18n keys for one credential field, most specific first.
 *
 * The provider decides what a field is *called*: Tencent Cloud says `SecretId`
 * where Alibaba Cloud says `AccessKey ID`, and DNSPod's pair is `密钥 ID` +
 * `Token` rather than a CAM key. The credential kind decides what the single
 * `secret_text` box means — a Cloudflare API token, a Google service-account
 * key document, or an opaque string — so the label is resolved from vendor +
 * kind + field.
 *
 * An unknown provider falls straight to the platform's neutral wording instead
 * of borrowing a neighbouring provider's term: `vendor_code` is only
 * shape-checked server-side, so a row can name a provider this build has never
 * heard of, and inventing a fact about it is worse than saying nothing.
 */
export function cloudAccountCredentialFieldLabelKeys(
  vendorCode: string,
  kind: string | undefined,
  field: IamCloudAccountCredentialField,
): readonly string[] {
  const vendor = normalizeCode(vendorCode);
  const keys: string[] = [];
  if (KNOWN_VENDOR_CODES.has(vendor)) {
    if (kind !== undefined && kind.trim().length > 0) {
      keys.push(
        `admin.iam.cloudAccounts.vendorCredentialLabels.${vendor}.${normalizeCode(kind)}.${field}`,
      );
    }
    keys.push(`admin.iam.cloudAccounts.vendorCredentialLabels.${vendor}.${field}`);
  }
  keys.push(`admin.iam.cloudAccounts.credentialFields.${field}`);
  return keys;
}

/** Regions one provider publishes; empty for providers with no region concept. */
export function cloudAccountVendorRegions(vendorCode: string): readonly string[] {
  return listIamCloudAccountVendorRegions(vendorCode);
}

/**
 * Whether a region is one the provider itself publishes.
 *
 * The region field stays free text (the column has no check and the resolver
 * never matches on it), so this only decides whether a value survives a
 * provider change: a region typed for one provider is almost certainly wrong for
 * another, but a shared code or an empty field is left alone.
 */
export function cloudAccountVendorAcceptsRegion(
  vendorCode: string,
  regionCode: string,
): boolean {
  return iamCloudAccountVendorAcceptsRegion(vendorCode, regionCode);
}

/**
 * The provider's own name and shape for the account identity it addresses
 * resources by.
 *
 * Every cloud has one, and they are different facts with different shapes:
 * Tencent calls it the APPID and uses it as the suffix of every COS bucket
 * (`<name>-<APPID>`), AWS calls it the account id, Google the project id, and
 * Azure the tenant id. The generic "Provider account ID (optional)" label is
 * honest but not *complete*: an operator who does not know that the Tencent
 * value is required for bucket addressing leaves it empty, and the storage
 * provider then has to derive it or fail.
 *
 * Keying this table by vendor is what lets one form ask the right question,
 * with the right validation, without a second copy per storage kind. Vendors
 * the table does not name fall back to the neutral label and accept any value:
 * `vendor_code` is only shape-checked server-side, so inventing a rule for an
 * unknown provider is worse than saying nothing.
 */
export interface CloudAccountExternalIdentityMeta {
  /** Dictionary key carrying the provider's own name for the value. */
  labelKey: string;
  placeholderKey: string;
  hintKey: string;
  /** Optional shape the provider itself enforces; omitted means free text. */
  pattern?: RegExp;
  /** Dictionary key for the "filled but malformed" message. */
  invalidKey?: string;
}

const VENDOR_EXTERNAL_IDENTITIES: Readonly<Record<string, CloudAccountExternalIdentityMeta>> = {
  tencent: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.tencent.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.tencent.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.tencent.hint',
    pattern: /^[0-9]{8,12}$/,
    invalidKey: 'admin.iam.cloudAccounts.form.externalIdentity.tencent.invalid',
  },
  aws: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.aws.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.aws.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.aws.hint',
    pattern: /^[0-9]{12}$/,
    invalidKey: 'admin.iam.cloudAccounts.form.externalIdentity.aws.invalid',
  },
  aliyun: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.aliyun.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.aliyun.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.aliyun.hint',
  },
  huawei: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.huawei.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.huawei.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.huawei.hint',
  },
  volcengine: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.volcengine.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.volcengine.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.volcengine.hint',
  },
  google: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.google.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.google.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.google.hint',
  },
  azure: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.azure.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.azure.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.azure.hint',
  },
  cloudflare: {
    labelKey: 'admin.iam.cloudAccounts.form.externalIdentity.cloudflare.label',
    placeholderKey: 'admin.iam.cloudAccounts.form.externalIdentity.cloudflare.placeholder',
    hintKey: 'admin.iam.cloudAccounts.form.externalIdentity.cloudflare.hint',
  },
};

/** The vendor's account-identity vocabulary, or `undefined` when it has none. */
export function cloudAccountExternalIdentity(
  vendorCode: string,
): CloudAccountExternalIdentityMeta | undefined {
  return VENDOR_EXTERNAL_IDENTITIES[normalizeCode(vendorCode)];
}

/**
 * Whether the filled account identity matches the shape its provider enforces.
 *
 * An empty value is valid for every vendor: the column is optional, and the
 * storage plane can still derive some values (Tencent's APPID from the bucket
 * inventory). The check only rejects a value that was filled and is malformed,
 * which is exactly the state that would otherwise be saved and fail later.
 */
export function isCloudAccountExternalAccountIdValid(
  vendorCode: string,
  value: string | undefined,
): boolean {
  const trimmed = (value ?? '').trim();
  if (trimmed.length === 0) {
    return true;
  }
  const meta = cloudAccountExternalIdentity(vendorCode);
  return meta?.pattern === undefined || meta.pattern.test(trimmed);
}

/** The provider-specific message for a malformed external account id. */
export function cloudAccountExternalAccountIdInvalidKey(
  vendorCode: string,
): string | undefined {
  return cloudAccountExternalIdentity(vendorCode)?.invalidKey;
}

export function isKnownCloudAccountCredentialKind(kind: string): boolean {
  return KNOWN_CREDENTIAL_KINDS.has(normalizeCode(kind));
}

export function isValidCloudAccountVendorCode(value: string): boolean {
  return CLOUD_ACCOUNT_VENDOR_CODE_PATTERN.test(value.trim().toLowerCase());
}

export function isValidCloudAccountCode(value: string): boolean {
  return CLOUD_ACCOUNT_CODE_PATTERN.test(value.trim().toLowerCase());
}

export function isValidCloudAccountDisplayName(value: string): boolean {
  const name = value.trim();
  return name.length > 0 && [...name].length <= 128;
}

/** Required draft fields that are empty. */
export function missingCloudAccountDraftFields(draft: CloudAccountDraft): CloudAccountDraftField[] {
  const missing: CloudAccountDraftField[] = [];
  if (draft.vendorCode.trim().length === 0) {
    missing.push('vendorCode');
  }
  if (draft.accountCode.trim().length === 0) {
    missing.push('accountCode');
  }
  if (draft.displayName.trim().length === 0) {
    missing.push('displayName');
  }
  return missing;
}

/** Filled draft fields whose shape the server would reject. */
export function invalidCloudAccountDraftFields(draft: CloudAccountDraft): CloudAccountDraftField[] {
  const invalid: CloudAccountDraftField[] = [];
  if (
    draft.vendorCode.trim().length > 0
    && !isValidCloudAccountVendorCode(draft.vendorCode)
  ) {
    invalid.push('vendorCode');
  }
  if (
    draft.accountCode.trim().length > 0
    && !isValidCloudAccountCode(draft.accountCode)
  ) {
    invalid.push('accountCode');
  }
  if (
    draft.displayName.trim().length > 0
    && !isValidCloudAccountDisplayName(draft.displayName)
  ) {
    invalid.push('displayName');
  }
  return invalid;
}

function readCredentialFieldValue(
  draft: CloudAccountCredentialDraft,
  field: IamCloudAccountCredentialField,
): string {
  switch (field) {
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID:
      return draft.accessKeyId.trim();
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_SECRET:
      return draft.secretAccessKey.trim();
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT:
      return draft.secretText.trim();
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN:
      return draft.sessionToken.trim();
    default:
      return '';
  }
}

/** Whether every field the identity shape declares carries a value. */
export function isCloudAccountCredentialDraftComplete(
  draft: CloudAccountCredentialDraft,
  accountType: string,
): boolean {
  const fields = cloudAccountRequiredCredentialFields(accountType);
  return fields.length > 0 && fields.every((field) => readCredentialFieldValue(draft, field).length > 0);
}

/** Whether every field the chosen credential kind declares carries a value. */
export function isCloudAccountCredentialKindDraftComplete(
  draft: CloudAccountCredentialDraft,
): boolean {
  const fields = cloudAccountCredentialKindFields(draft.credentialKind);
  return fields.length > 0 && fields.every((field) => readCredentialFieldValue(draft, field).length > 0);
}

/**
 * Whether an expiry input can be handed to the route.
 *
 * The input is a `datetime-local` control (or an empty string), while the
 * service parses RFC3339, so the value is normalized when the body is built.
 * An unparseable value is a form error rather than a silently dropped field —
 * a credential that should expire but never does is the worse outcome.
 */
export function isValidCloudAccountCredentialExpiry(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length === 0 || !Number.isNaN(new Date(trimmed).getTime());
}

/** One credential field's current form value, untrimmed. */
export function cloudAccountCredentialDraftFieldValue(
  draft: CloudAccountCredentialDraft,
  field: IamCloudAccountCredentialField,
): string {
  switch (field) {
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID:
      return draft.accessKeyId;
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_SECRET:
      return draft.secretAccessKey;
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT:
      return draft.secretText;
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN:
      return draft.sessionToken;
    default:
      return '';
  }
}

/** Write one credential field of a draft, leaving the others alone. */
export function cloudAccountCredentialDraftWithField(
  draft: CloudAccountCredentialDraft,
  field: IamCloudAccountCredentialField,
  value: string,
): CloudAccountCredentialDraft {
  switch (field) {
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID:
      return { ...draft, accessKeyId: value };
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_SECRET:
      return { ...draft, secretAccessKey: value };
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT:
      return { ...draft, secretText: value };
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN:
      return { ...draft, sessionToken: value };
    default:
      return draft;
  }
}

/**
 * RFC3339 timestamp → the `datetime-local` value a form control reads.
 *
 * The reveal answers an RFC3339 instant while the control wants local wall clock
 * to the minute, so seconds and zone are dropped here and restored from the
 * operator's own zone when the body is built. An unparseable value reads as empty
 * rather than as `Invalid Date` inside an input.
 */
export function toDatetimeLocalValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (trimmed.length === 0) {
    return '';
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

/**
 * Seed the credential form from the reveal read-back.
 *
 * The stored values land field by field, which is what makes the edit an edit
 * rather than a blind rotation. A read-back that answered `configured: false` —
 * or that the caller was not allowed to make — seeds empty fields, so nothing is
 * ever presented as "what was stored".
 */
export function cloudAccountCredentialDraftFromReveal(
  reveal: CloudAccountRevealedCredential | undefined,
  accountType: string,
): CloudAccountCredentialDraft {
  const configured = reveal?.configured === true ? reveal : undefined;
  const kind =
    configured?.credentialKind
    ?? iamCloudAccountTypeCredentialKind(normalizeCode(accountType))
    ?? DEFAULT_CREDENTIAL_KIND;
  return {
    credentialKind: kind,
    credentialName: configured?.credentialName ?? DEFAULT_CREDENTIAL_NAME,
    accessKeyId: configured?.accessKeyId ?? '',
    secretAccessKey: configured?.secretAccessKey ?? '',
    secretText: configured?.secretText ?? '',
    sessionToken: configured?.sessionToken ?? '',
    expiresAt: toDatetimeLocalValue(configured?.expiresAt),
  };
}

function revealedFieldValue(
  field: IamCloudAccountCredentialField,
  reveal: CloudAccountRevealedCredential | undefined,
): string {
  if (reveal === undefined || !reveal.configured) {
    return '';
  }
  switch (field) {
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID:
      return reveal.accessKeyId ?? '';
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_SECRET:
      return reveal.secretAccessKey ?? '';
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT:
      return reveal.secretText ?? '';
    case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN:
      return reveal.sessionToken ?? '';
    default:
      return '';
  }
}

function expiryMinute(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return '';
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? trimmed : String(Math.floor(parsed.getTime() / 60000));
}

/**
 * Whether the credential form now describes something different from what is
 * stored, so saving has to rotate it.
 *
 * The comparison is per field of the identity shape the form now shows, against
 * the value the reveal seeded — an account edit that only renamed the account
 * must not bump the credential version, because consumers key caches on it.
 * Without a usable read-back nothing can be called unchanged: any typed value
 * counts, and blanks stay "nothing to write".
 *
 * The expiry is compared to the minute because the control only carries minutes;
 * a second-level difference is the form's own precision loss, not an edit.
 */
export function cloudAccountCredentialDraftDiffers(
  draft: CloudAccountCredentialDraft,
  reveal: CloudAccountRevealedCredential | undefined,
  accountType: string,
): boolean {
  const fields = cloudAccountRequiredCredentialFields(accountType);
  if (fields.length === 0) {
    return false;
  }
  if (
    fields.some(
      (field) =>
        cloudAccountCredentialDraftFieldValue(draft, field) !== revealedFieldValue(field, reveal),
    )
  ) {
    return true;
  }
  if (reveal === undefined || !reveal.configured) {
    return false;
  }
  return expiryMinute(draft.expiresAt) !== expiryMinute(toDatetimeLocalValue(reveal.expiresAt));
}

export function emptyCloudAccountCredentialDraft(kind?: string): CloudAccountCredentialDraft {
  return {
    credentialKind: kind ?? DEFAULT_CREDENTIAL_KIND,
    credentialName: DEFAULT_CREDENTIAL_NAME,
    accessKeyId: '',
    secretAccessKey: '',
    secretText: '',
    sessionToken: '',
    expiresAt: '',
  };
}

/** The create request. Absent optional keys are omitted, never sent as `null`. */
export function buildCloudAccountCreateBody(draft: CloudAccountDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {
    vendorCode: draft.vendorCode.trim().toLowerCase(),
    accountCode: draft.accountCode.trim().toLowerCase(),
    displayName: draft.displayName.trim(),
    scopeType: draft.scopeType,
    accountType: normalizeCode(draft.accountType),
    environment: normalizeCode(draft.environment),
  };
  const regionCode = draft.regionCode.trim();
  if (regionCode.length > 0) {
    body.regionCode = regionCode;
  }
  const externalAccountId = draft.externalAccountId.trim();
  if (externalAccountId.length > 0) {
    body.externalAccountId = externalAccountId;
  }
  if (draft.capabilityCodes.length > 0) {
    body.capabilityCodes = [...draft.capabilityCodes];
  }
  if (draft.isDefault) {
    body.isDefault = true;
  }
  return body;
}

/**
 * The update request.
 *
 * `vendorCode` / `accountCode` / `scopeType` are immutable on this route, so
 * they never appear in a PATCH body. Empty optional text is omitted rather than
 * sent as an empty string: the service reads a blank value as "not provided",
 * so sending one would pretend to clear a field it keeps.
 */
export function buildCloudAccountUpdateBody(draft: CloudAccountDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {
    displayName: draft.displayName.trim(),
    accountType: normalizeCode(draft.accountType),
    environment: normalizeCode(draft.environment),
  };
  // `status` is required on the draft, but a caller that builds a draft by hand
  // may omit it; an absent status means "leave the row's status alone".
  const status = normalizeCode(draft.status ?? '');
  if (status.length > 0) {
    body.status = status;
  }
  const regionCode = draft.regionCode.trim();
  if (regionCode.length > 0) {
    body.regionCode = regionCode;
  }
  const externalAccountId = draft.externalAccountId.trim();
  if (externalAccountId.length > 0) {
    body.externalAccountId = externalAccountId;
  }
  body.capabilityCodes = [...draft.capabilityCodes];
  return body;
}

/** Credential write body. Sending it again for the same slot rotates it. */
export function buildCloudAccountCredentialBody(
  draft: CloudAccountCredentialDraft,
): Record<string, unknown> {
  const kind = normalizeCode(draft.credentialKind);
  const fields = iamCloudAccountCredentialKindFields(kind);
  const body: Record<string, unknown> = {
    credentialKind: kind,
    credentialName: draft.credentialName.trim() || DEFAULT_CREDENTIAL_NAME,
  };
  for (const field of fields) {
    const value = readCredentialFieldValue(draft, field);
    switch (field) {
      case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_ID:
        body.accessKeyId = value;
        break;
      case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_KEY_SECRET:
        body.secretAccessKey = value;
        break;
      case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SECRET_TEXT:
        body.secretText = value;
        break;
      case IAM_CLOUD_ACCOUNT_CREDENTIAL_FIELD_SESSION_TOKEN:
        body.sessionToken = value;
        break;
      default:
        break;
    }
  }
  // The session token is the third part of a temporary credential and is not one
  // of the *kind's* fields (`access_key_pair` has two halves), so iterating the
  // kind alone silently dropped it: a temporary credential would be written
  // without the token that proves the grant. The route accepts it beside any
  // kind, so it rides along whenever the form collected one.
  const sessionToken = draft.sessionToken.trim();
  if (sessionToken.length > 0) {
    body.sessionToken = sessionToken;
  }
  const expiresAt = draft.expiresAt.trim();
  if (expiresAt.length > 0) {
    const parsed = new Date(expiresAt);
    if (!Number.isNaN(parsed.getTime())) {
      body.expiresAt = parsed.toISOString();
    }
  }
  return body;
}

/** Scope-level labels in resolution order (narrowest first), as the contract defines it. */
export const CLOUD_ACCOUNT_SCOPE_ORDER: readonly IamCloudAccountScopeLevel[] = IAM_CLOUD_ACCOUNT_SCOPE_LEVELS;
