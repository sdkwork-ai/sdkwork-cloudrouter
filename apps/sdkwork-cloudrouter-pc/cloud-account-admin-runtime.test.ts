import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  buildCloudAccountCreateBody,
  buildCloudAccountCredentialBody,
  buildCloudAccountUpdateBody,
  cloudAccountCredentialDraftDiffers,
  cloudAccountCredentialDraftFromReveal,
  cloudAccountCredentialFieldLabelKeys,
  cloudAccountCredentialKindForType,
  cloudAccountExternalAccountIdInvalidKey,
  cloudAccountExternalIdentity,
  cloudAccountRequiredCredentialFields,
  cloudAccountScopeLabelKey,
  cloudAccountStatusLabelKey,
  cloudAccountVendorLabelKey,
  cloudAccountVendorAcceptsRegion,
  cloudAccountVendorRegions,
  isCloudAccountExternalAccountIdValid,
  emptyCloudAccountCredentialDraft,
  invalidCloudAccountDraftFields,
  isCloudAccountCredentialDraftComplete,
  isValidCloudAccountCredentialExpiry,
  missingCloudAccountDraftFields,
  parseCloudAccountCredentials,
  parseCloudAccountPage,
  readableCloudAccountScopeLevels,
  toCloudAccountRevealedCredential,
  toCloudAccountRecord,
  type CloudAccountDraft,
} from './packages/sdkwork-cloudrouter-pc-admin-iam/src/cloudAccounts/cloudAccountModel.ts';

/**
 * The cloud account page is a projection over the platform IAM account center
 * (`/backend/v3/api/iam/provider_accounts`). These tests pin the parts that are
 * easy to get silently wrong: the wire projections the page parses, the
 * request bodies it sends (immutable fields never ride a PATCH), and the
 * ownership-level projection that decides which levels the admin surface may
 * offer.
 */

const accountRow = {
  id: 'iampacct-01',
  uuid: 'uuid-01',
  tenantId: '100001',
  organizationId: '0',
  scopeType: 'tenant',
  vendorCode: 'aliyun',
  accountCode: 'ops-primary',
  displayName: '运维主账号',
  accountType: 'long_term_key',
  environment: 'production',
  capabilityCodes: ['dns'],
  regionCode: 'cn-hangzhou',
  isDefault: true,
  status: 'active',
  version: '3',
  credentialConfigured: true,
  credentialCount: '2',
  updatedAt: '2026-11-20T02:00:00Z',
};

test('cloud account page parses the provider-account listing projection', () => {
  const page = parseCloudAccountPage({
    items: [accountRow, { id: '' }],
    pageInfo: { mode: 'offset', page: 2, pageSize: 20, totalItems: '21', hasMore: true },
  });

  assert.equal(page.items.length, 1, 'a row without an id is unreadable and must be dropped');
  assert.equal(page.items[0]?.id, 'iampacct-01');
  assert.equal(page.items[0]?.credentialCount, 2, 'credentialCount arrives as an int64 string');
  assert.equal(page.items[0]?.credentialConfigured, true);
  assert.equal(page.items[0]?.isDefault, true);
  assert.equal(page.items[0]?.scopeType, 'tenant');
  assert.equal(page.items[0]?.regionCode, 'cn-hangzhou');
  assert.deepEqual(page.items[0]?.capabilityCodes, ['dns']);
  assert.equal(page.total, 21, 'total reads pageInfo.totalItems rather than the page length');
  assert.equal(page.pageInfo?.hasMore, true);
});

test('cloud account page falls back to the loaded rows when page info is absent', () => {
  const page = parseCloudAccountPage({ items: [accountRow] });
  assert.equal(page.total, 1);
  assert.equal(page.pageInfo, undefined);
});

test('cloud account record tolerates a bare projection and rejects unreadable rows', () => {
  assert.equal(toCloudAccountRecord(null), undefined);
  assert.equal(toCloudAccountRecord({ displayName: 'no id' }), undefined);
  const record = toCloudAccountRecord({ id: 'iampacct-02', credentialCount: 'not-a-number' });
  assert.equal(record?.credentialConfigured, false);
  assert.equal(record?.credentialCount, 0);
  assert.deepEqual(record?.capabilityCodes, []);
});

test('credential listing parses the projection that carries no ciphertext', () => {
  const credentials = parseCloudAccountCredentials({
    items: [
      {
        id: 'iamcred-01',
        providerAccountId: 'iampacct-01',
        credentialKind: 'access_key_pair',
        credentialName: 'default',
        maskedLabel: 'LTAI****9xQ',
        secretFingerprint: 'sha256:abcdef',
        status: 'active',
        expiresAt: '2027-01-01T00:00:00Z',
      },
      { providerAccountId: 'iampacct-01' },
    ],
  });
  assert.equal(credentials.length, 1);
  assert.equal(credentials[0]?.maskedLabel, 'LTAI****9xQ');
  assert.equal(credentials[0]?.status, 'active');
  assert.equal(
    'secretCiphertext' in (credentials[0] ?? {}),
    false,
    'the listing projection must never carry secret material',
  );
});

test('label keys resolve known vocabulary and stay undefined for unknown vendors', () => {
  assert.equal(cloudAccountVendorLabelKey('aliyun'), 'admin.iam.cloudAccounts.vendors.aliyun');
  assert.equal(cloudAccountVendorLabelKey('Cloudflare'), 'admin.iam.cloudAccounts.vendors.cloudflare');
  assert.equal(
    cloudAccountVendorLabelKey('some-cloud'),
    undefined,
    'an unknown vendor renders its code rather than a borrowed label',
  );
  assert.equal(cloudAccountScopeLabelKey('platform'), 'admin.iam.cloudAccounts.scopes.platform');
  assert.equal(cloudAccountStatusLabelKey('disabled'), 'admin.iam.cloudAccounts.statuses.disabled');
});

test('ownership levels mirror the server gates instead of collapsing them', () => {
  assert.deepEqual(
    readableCloudAccountScopeLevels(['iam.provider_accounts.read']),
    ['user'],
    'a member without manage_shared is offered personal accounts only',
  );
  assert.deepEqual(
    readableCloudAccountScopeLevels(['*']),
    ['user', 'organization', 'tenant'],
    'manage_shared adds the shared levels but not the platform default',
  );
  assert.deepEqual(
    readableCloudAccountScopeLevels(['*'], '100001'),
    ['user', 'organization', 'tenant', 'platform'],
    'the platform default additionally needs membership of the platform tenant',
  );
});

const draft: CloudAccountDraft = {
  vendorCode: 'Aliyun',
  accountCode: 'ops-primary',
  displayName: '运维主账号',
  scopeType: 'tenant',
  accountType: 'long_term_key',
  environment: 'production',
  regionCode: 'cn-hangzhou',
  externalAccountId: '',
  capabilityCodes: ['dns'],
  isDefault: true,
  status: 'active',
};

test('draft validation mirrors the service regexes', () => {
  assert.deepEqual(missingCloudAccountDraftFields(draft), []);
  assert.deepEqual(invalidCloudAccountDraftFields(draft), [], 'vendor and code are normalized before matching');
  assert.deepEqual(invalidCloudAccountDraftFields({ ...draft, accountCode: 'A' }), ['accountCode']);
  assert.deepEqual(invalidCloudAccountDraftFields({ ...draft, vendorCode: 'Ali Cloud' }), ['vendorCode']);
  assert.deepEqual(missingCloudAccountDraftFields({ ...draft, displayName: '   ' }), ['displayName']);
});

test('create body normalizes identity fields and omits absent optional keys', () => {
  assert.deepEqual(buildCloudAccountCreateBody(draft), {
    vendorCode: 'aliyun',
    accountCode: 'ops-primary',
    displayName: '运维主账号',
    scopeType: 'tenant',
    accountType: 'long_term_key',
    environment: 'production',
    regionCode: 'cn-hangzhou',
    capabilityCodes: ['dns'],
    isDefault: true,
  });
  assert.deepEqual(buildCloudAccountCreateBody({ ...draft, regionCode: '  ', isDefault: false }), {
    vendorCode: 'aliyun',
    accountCode: 'ops-primary',
    displayName: '运维主账号',
    scopeType: 'tenant',
    accountType: 'long_term_key',
    environment: 'production',
    capabilityCodes: ['dns'],
  });
});

test('update body never carries immutable identity fields', () => {
  const update = buildCloudAccountUpdateBody({ ...draft, regionCode: '', capabilityCodes: [] });
  assert.equal('vendorCode' in update, false);
  assert.equal('accountCode' in update, false);
  assert.equal('scopeType' in update, false);
  assert.equal('isDefault' in update, false);
  assert.equal('ownerUserId' in update, false);
  assert.equal(update.status, 'active', 'the status the form shows is the status saved');
  assert.equal('regionCode' in update, false, 'a blank optional value is omitted rather than sent empty');
  assert.deepEqual(update.capabilityCodes, [], 'an explicit empty capability list clears the restriction');
});

test('the reveal projection parses both the masked-and-plaintext states', () => {
  assert.deepEqual(
    toCloudAccountRevealedCredential({ configured: false, providerAccountId: 'pa-1' }),
    { configured: false, providerAccountId: 'pa-1' },
    'an account without a credential is a state, not an error',
  );
  const revealed = toCloudAccountRevealedCredential({
    configured: true,
    providerAccountId: 'pa-1',
    credentialId: 'cred-1',
    credentialName: 'default',
    credentialKind: 'access_key_pair',
    credentialVersion: '7',
    accessKeyId: 'AK123',
    secretAccessKey: 'SK456',
    expiresAt: '2030-01-02T03:04:05Z',
  });
  assert.equal(revealed?.configured, true);
  assert.equal(revealed?.credentialVersion, '7', 'int64 ids arrive as strings (API_SPEC 13.6)');
  assert.equal(revealed?.accessKeyId, 'AK123');
  assert.equal(
    toCloudAccountRevealedCredential({ configured: true }),
    undefined,
    'a configured payload without an account id is unreadable rather than half-seeded',
  );
});

test('the edit form seeds its credential fields from the reveal, and only rotates on change', () => {
  const revealed = toCloudAccountRevealedCredential({
    configured: true,
    providerAccountId: 'pa-1',
    credentialId: 'cred-1',
    credentialName: 'default',
    credentialKind: 'access_key_pair',
    credentialVersion: '1',
    accessKeyId: 'AK123',
    secretAccessKey: 'SK456',
    expiresAt: '2030-01-02T03:04:05.000Z',
  });

  const seeded = cloudAccountCredentialDraftFromReveal(revealed, 'long_term_key');
  assert.equal(seeded.accessKeyId, 'AK123');
  assert.equal(seeded.secretAccessKey, 'SK456');
  assert.match(seeded.expiresAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'the control reads local wall clock');
  assert.equal(
    cloudAccountCredentialDraftDiffers(seeded, revealed, 'long_term_key'),
    false,
    'opening the form and saving it unchanged must not bump the credential version',
  );
  assert.equal(
    cloudAccountCredentialDraftDiffers(
      { ...seeded, secretAccessKey: 'SK-CHANGED' },
      revealed,
      'long_term_key',
    ),
    true,
  );

  const noReveal = cloudAccountCredentialDraftFromReveal(undefined, 'long_term_key');
  assert.equal(
    cloudAccountCredentialDraftDiffers(noReveal, undefined, 'long_term_key'),
    false,
    'a refused read-back with empty fields writes nothing',
  );
  assert.equal(
    cloudAccountCredentialDraftDiffers(
      { ...noReveal, accessKeyId: 'AK-NEW', secretAccessKey: 'SK-NEW' },
      undefined,
      'long_term_key',
    ),
    true,
  );
  assert.equal(
    cloudAccountCredentialDraftDiffers(seeded, revealed, 'managed_identity'),
    false,
    'a shape that keeps no secret here never rotates one',
  );

  assert.deepEqual(
    cloudAccountRequiredCredentialFields('temporary_credential'),
    ['key_id', 'key_secret', 'session_token'],
    'the session token belongs to the temporary shape',
  );
});

test('credential field labels follow the provider, then fall back to the platform wording', () => {
  assert.deepEqual(
    cloudAccountCredentialFieldLabelKeys('aws', 'access_key_pair', 'key_id'),
    [
      'admin.iam.cloudAccounts.vendorCredentialLabels.aws.access_key_pair.key_id',
      'admin.iam.cloudAccounts.vendorCredentialLabels.aws.key_id',
      'admin.iam.cloudAccounts.credentialFields.key_id',
    ],
  );
  assert.deepEqual(
    cloudAccountCredentialFieldLabelKeys('acme_storage', 'secret_text', 'secret_text'),
    ['admin.iam.cloudAccounts.credentialFields.secret_text'],
    'an unknown provider gets no invented vendor name',
  );
});

test('regions are offered per provider and stay free text', () => {
  assert.ok(cloudAccountVendorRegions('aliyun').includes('cn-hangzhou'));
  assert.deepEqual(cloudAccountVendorRegions('cloudflare'), [], 'Cloudflare has no region concept');
  assert.equal(cloudAccountVendorAcceptsRegion('aliyun', 'cn-hangzhou'), true);
  assert.equal(
    cloudAccountVendorAcceptsRegion('aws', 'cn-hangzhou'),
    false,
    'a region typed for one provider is dropped on a provider change',
  );
  assert.equal(cloudAccountVendorAcceptsRegion('aws', 'ap-southeast-1'), true);
  assert.equal(cloudAccountVendorAcceptsRegion('aws', 'my-private-region'), false);
  assert.equal(cloudAccountVendorAcceptsRegion('aws', ''), true, 'an empty region always survives');
});

test('each provider contributes its own account identity vocabulary and shape', () => {
  assert.equal(
    cloudAccountExternalIdentity('tencent')?.labelKey,
    'admin.iam.cloudAccounts.form.externalIdentity.tencent.label',
    'Tencent calls the value APPID and uses it as the COS bucket suffix',
  );
  assert.equal(
    cloudAccountExternalIdentity(' TENCENT ')?.invalidKey,
    'admin.iam.cloudAccounts.form.externalIdentity.tencent.invalid',
    'matching is case- and padding-insensitive, like the region table',
  );
  assert.equal(cloudAccountExternalIdentity('aws')?.pattern?.source, '^[0-9]{12}$');
  assert.equal(
    cloudAccountExternalIdentity('minio'),
    undefined,
    'a provider with no addressable account identity gets the neutral label',
  );

  // Empty is always valid: the column is optional and the storage plane can
  // still derive the value (Tencent derives the APPID from the bucket list).
  assert.equal(isCloudAccountExternalAccountIdValid('tencent', ''), true);
  assert.equal(isCloudAccountExternalAccountIdValid('tencent', '1253947560'), true);
  // 8 digits is a legacy allocation and stays valid; 7 is not an APPID.
  assert.equal(isCloudAccountExternalAccountIdValid('tencent', '12539475'), true);
  assert.equal(isCloudAccountExternalAccountIdValid('tencent', '1253947'), false);
  assert.equal(isCloudAccountExternalAccountIdValid('tencent', 'cos-main'), false);
  assert.equal(isCloudAccountExternalAccountIdValid('aws', '123456789012'), true);
  assert.equal(isCloudAccountExternalAccountIdValid('aws', '1234567890123'), false);
  assert.equal(
    isCloudAccountExternalAccountIdValid('aliyun', 'anything'),
    true,
    'a vendor without a published shape accepts free text',
  );
  assert.equal(
    cloudAccountExternalAccountIdInvalidKey('tencent'),
    'admin.iam.cloudAccounts.form.externalIdentity.tencent.invalid',
  );
  assert.equal(cloudAccountExternalAccountIdInvalidKey('minio'), undefined);
});

test('the account identity travels with the create and update bodies', () => {
  const identityDraft: CloudAccountDraft = { ...draft, externalAccountId: '1253947560' };
  assert.equal(buildCloudAccountCreateBody(identityDraft).externalAccountId, '1253947560');
  assert.equal(buildCloudAccountUpdateBody(identityDraft).externalAccountId, '1253947560');
  assert.equal(
    'externalAccountId' in buildCloudAccountCreateBody({ ...draft, externalAccountId: '' }),
    false,
    'an empty optional value is omitted rather than sent empty',
  );
});

test('credential body follows the chosen kind and normalizes the expiry to RFC3339', () => {
  assert.equal(cloudAccountCredentialKindForType('temporary_credential'), 'access_key_pair');
  assert.equal(cloudAccountCredentialKindForType('managed_identity'), undefined);
  assert.deepEqual(cloudAccountRequiredCredentialFields('temporary_credential'), [
    'key_id',
    'key_secret',
    'session_token',
  ]);

  const credentialDraft = {
    ...emptyCloudAccountCredentialDraft('access_key_pair'),
    accessKeyId: 'AK',
    secretAccessKey: 'SK',
    expiresAt: '2030-01-02T03:04',
  };
  assert.equal(isCloudAccountCredentialDraftComplete(credentialDraft, 'long_term_key'), true);
  const body = buildCloudAccountCredentialBody(credentialDraft);
  assert.equal(body.credentialKind, 'access_key_pair');
  assert.equal(body.credentialName, 'default');
  assert.equal(body.accessKeyId, 'AK');
  assert.equal(body.secretAccessKey, 'SK');
  assert.match(String(body.expiresAt), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

  assert.equal(isValidCloudAccountCredentialExpiry(''), true);
  assert.equal(isValidCloudAccountCredentialExpiry('2030-01-02T03:04'), true);
  assert.equal(isValidCloudAccountCredentialExpiry('not-a-date'), false);
});

test('a temporary credential keeps its session token in the write body', () => {
  const draft = {
    ...emptyCloudAccountCredentialDraft('access_key_pair'),
    accessKeyId: 'AK',
    secretAccessKey: 'SK',
    sessionToken: 'SESSION-TOKEN',
  };
  const body = buildCloudAccountCredentialBody(draft);
  assert.equal(
    body.sessionToken,
    'SESSION-TOKEN',
    'the token is not a field of access_key_pair, so the kind loop alone dropped it',
  );
  assert.deepEqual(
    Object.keys(buildCloudAccountCredentialBody({ ...draft, sessionToken: '   ' })).sort(),
    ['accessKeyId', 'credentialKind', 'credentialName', 'secretAccessKey'],
    'a blank token is omitted rather than written as an empty string',
  );
});

/**
 * The detail dialog is a record view: it must use the extra room instead of
 * scrolling. The previous shape capped the panel at `max-w-3xl` and let the
 * panel scroll, so the six-column credential table pushed a second, horizontal
 * scrollbar through the dialog and cut the status column off screen.
 */
/**
 * Two-column field rows must not push one control down.
 *
 * A field is a one-column grid (`display: grid`). When the sibling cell in the
 * same row carries a helper line, the row is taller, and without
 * `align-content: start` / `items-start` the shorter cell's auto rows stretch
 * and its control sits below the neighbouring input — the "环境" vs "区域"
 * misalignment. Both halves of the fix are asserted because either one alone
 * can be undone by a later refactor of the field wrapper or the grid.
 */
test('two-column field grids keep controls on one line', () => {
  const css = readFileSync(new URL('./src/index.css', import.meta.url), 'utf8') + readFileSync(new URL('./src/styles/feature.css', import.meta.url), 'utf8');
  const fieldRule = css.match(/\.admin-field \{\s*display: grid[^}]*\}/u)?.[0] ?? '';
  assert.match(
    fieldRule,
    /align-content:\s*start/u,
    'a stretched field cell must pack its label and control at the top',
  );
  assert.match(
    css,
    /label\.grid\s*\{[^}]*align-content:\s*start[^}]*\}/u,
    'the Tailwind-grid field wrappers used by other admin forms must follow the same rule',
  );

  const dialog = readFileSync(
    new URL(
      './packages/sdkwork-cloudrouter-pc-admin-iam/src/cloudAccounts/CloudAccountEditorDialog.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  assert.ok(
    dialog.includes('grid items-start gap-4 sm:grid-cols-2'),
    'the identity/account field grids must not stretch their cells',
  );

  const workspace = readFileSync(
    new URL(
      './packages/sdkwork-cloudrouter-pc-admin-iam/src/cloudAccounts/CloudAccountsWorkspace.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  assert.ok(
    workspace.includes('grid items-start gap-4 sm:grid-cols-2'),
    'the credential rotation dialog grid follows the same rule',
  );
});

test('credential secret fields stack one per row so long keys are readable', () => {
  const dialog = readFileSync(
    new URL(
      './packages/sdkwork-cloudrouter-pc-admin-iam/src/cloudAccounts/CloudAccountEditorDialog.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  assert.ok(
    dialog.includes('<div className="grid items-start gap-3" data-cloud-account-credential-fields>'),
    'the edit credential fields use a single-column stack',
  );

  const workspace = readFileSync(
    new URL(
      './packages/sdkwork-cloudrouter-pc-admin-iam/src/cloudAccounts/CloudAccountsWorkspace.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  assert.ok(
    workspace.includes('<div className="grid items-start gap-4" data-cloud-account-credential-fields>'),
    'the credential rotation fields use a single-column stack',
  );
});

test('cloud account detail dialog takes 70% of the viewport without a nested scrollbar', () => {
  const workspaceSource = readFileSync(
    new URL(
      './packages/sdkwork-cloudrouter-pc-admin-iam/src/cloudAccounts/CloudAccountsWorkspace.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  const surfaceSource = readFileSync(
    new URL(
      './packages/sdkwork-cloudrouter-pc-admin-iam/src/components/adminSurface.ts',
      import.meta.url,
    ),
    'utf8',
  );

  assert.ok(
    workspaceSource.includes('widthClass="w-[70vw] max-w-[70vw]"'),
    'the record dialog is 70% of the screen wide',
  );
  assert.ok(
    workspaceSource.includes('heightClass="h-[70vh]"'),
    'the record dialog is 70% of the screen tall',
  );
  assert.ok(
    surfaceSource.includes('export const ADMIN_MODAL_PANEL_FIXED_CLASS'),
    'the fixed frame is the one the shell switches to for a sized dialog',
  );
  assert.ok(
    surfaceSource.includes('flex min-h-0 flex-col overflow-hidden'),
    'the fixed frame clips instead of scrolling its own content',
  );
  assert.equal(
    surfaceSource.includes('overflow-auto rounded-lg border'),
    false,
    'a region nested inside a dialog must not open a second scroll area',
  );
  assert.ok(
    workspaceSource.includes('break-all font-mono text-xs'),
    'long masked labels and fingerprints wrap instead of widening the table',
  );
});
