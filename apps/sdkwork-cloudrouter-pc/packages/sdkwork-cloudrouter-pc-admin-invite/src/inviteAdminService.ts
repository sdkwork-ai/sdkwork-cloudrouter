/**
 * The Cloud Router invite program service.
 *
 * All invite administration goes through the IAM Backend API: the invite program
 * is an IAM capability, and Cloud Router is an integrator that renders it rather
 * than a second owner of the data. This module is the only place in the admin
 * bundle that names an SDK method, so the console contains no request wiring.
 */

import {
  ensureSdkworkApiSuccess,
  getSdkworkAppbaseBackendSdkClient,
  readApiRecord,
  readBoolean,
  readNumber,
  readString,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

/** Resolved invite program policy. */
export interface CloudRouterInviteSettings {
  enabled: boolean;
  registerRequired: boolean;
  loginRequired: boolean;
  oauthSignupRequired: boolean;
  rejectInvalidSuppliedCode: boolean;
  selfServiceCodes: boolean;
  maxActiveCodesPerUser: number;
  defaultCodeMaxUses: number;
  bindInvitee: boolean;
  rewardsEnabled: boolean;
}

/** The policy fields an operator may change. */
export type CloudRouterInviteSettingsUpdate = Partial<CloudRouterInviteSettings>;

/** One issued invite code. */
export interface CloudRouterInviteCode {
  inviteCodeId: string;
  inviteCode: string;
  ownerUserId: string;
  campaignId: string | null;
  issuer: string;
  status: string;
  maxUses: number;
  usedCount: number;
  remainingUses: number | null;
  expiresAt: string | null;
  label: string;
  createdAt: string;
}

/** One configured incentive rule. */
export interface CloudRouterInviteRewardRule {
  rewardRuleId: string;
  name: string;
  description: string;
  status: string;
  rewardType: string;
  amount: string;
  target: string;
  trigger: string;
  maxGrantsPerInviter: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * The payload for creating or updating a rule.
 *
 * Carries an index signature because the generated client types a command body as
 * `AppbaseOperationCommand` (an open object): the rule fields are documented in the
 * OpenAPI contract, and this adapter is what turns them into the wire shape.
 */
export interface CloudRouterInviteRewardRuleWrite {
  name?: string;
  description?: string;
  status?: string;
  rewardType?: string;
  amount?: string;
  target?: string;
  trigger?: string;
  maxGrantsPerInviter?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  readonly [key: string]: unknown;
}

/** One row of the reward grant ledger. */
export interface CloudRouterInviteRewardGrant {
  rewardGrantId: string;
  bindingId: string;
  rewardRuleId: string;
  beneficiaryUserId: string;
  target: string;
  rewardType: string;
  amount: string;
  status: string;
  attemptCount: number;
  lastError: string | null;
  settledAt: string | null;
  createdAt: string;
}

/** One page of a list resource. */
export interface CloudRouterInvitePage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

function readNullableString(record: ApiRecord, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' ? value : null;
}

function readNullableNumber(record: ApiRecord, key: string): number | null {
  const value = record[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toPolicy(record: ApiRecord): CloudRouterInviteSettings {
  return {
    enabled: readBoolean(record, 'enabled', false),
    registerRequired: readBoolean(record, 'registerRequired', false),
    loginRequired: readBoolean(record, 'loginRequired', false),
    oauthSignupRequired: readBoolean(record, 'oauthSignupRequired', false),
    // Defaults to true because the server treats a supplied-but-invalid code as
    // an error unless an operator explicitly relaxes it; showing "off" here would
    // misreport the live behaviour.
    rejectInvalidSuppliedCode: readBoolean(record, 'rejectInvalidSuppliedCode', true),
    selfServiceCodes: readBoolean(record, 'selfServiceCodes', true),
    maxActiveCodesPerUser: readNumber(record, 'maxActiveCodesPerUser', 1),
    defaultCodeMaxUses: readNumber(record, 'defaultCodeMaxUses', 0),
    bindInvitee: readBoolean(record, 'bindInvitee', true),
    rewardsEnabled: readBoolean(record, 'rewardsEnabled', true),
  };
}

function toCode(record: ApiRecord): CloudRouterInviteCode {
  return {
    inviteCodeId: readString(record, 'inviteCodeId', ''),
    inviteCode: readString(record, 'inviteCode', ''),
    ownerUserId: readString(record, 'ownerUserId', ''),
    campaignId: readNullableString(record, 'campaignId'),
    issuer: readString(record, 'issuer', 'user'),
    status: readString(record, 'status', 'active'),
    maxUses: readNumber(record, 'maxUses', 0),
    usedCount: readNumber(record, 'usedCount', 0),
    remainingUses: readNullableNumber(record, 'remainingUses'),
    expiresAt: readNullableString(record, 'expiresAt'),
    label: readString(record, 'label', ''),
    createdAt: readString(record, 'createdAt', ''),
  };
}

function toRule(record: ApiRecord): CloudRouterInviteRewardRule {
  return {
    rewardRuleId: readString(record, 'rewardRuleId', ''),
    name: readString(record, 'name', ''),
    description: readString(record, 'description', ''),
    status: readString(record, 'status', 'draft'),
    rewardType: readString(record, 'rewardType', 'points'),
    amount: readString(record, 'amount', ''),
    target: readString(record, 'target', 'inviter'),
    trigger: readString(record, 'trigger', 'registration'),
    maxGrantsPerInviter: readNumber(record, 'maxGrantsPerInviter', 0),
    startsAt: readNullableString(record, 'startsAt'),
    endsAt: readNullableString(record, 'endsAt'),
    createdAt: readString(record, 'createdAt', ''),
    updatedAt: readString(record, 'updatedAt', ''),
  };
}

function toGrant(record: ApiRecord): CloudRouterInviteRewardGrant {
  return {
    rewardGrantId: readString(record, 'rewardGrantId', ''),
    bindingId: readString(record, 'bindingId', ''),
    rewardRuleId: readString(record, 'rewardRuleId', ''),
    beneficiaryUserId: readString(record, 'beneficiaryUserId', ''),
    target: readString(record, 'target', 'inviter'),
    rewardType: readString(record, 'rewardType', 'points'),
    amount: readString(record, 'amount', ''),
    status: readString(record, 'status', 'pending'),
    attemptCount: readNumber(record, 'attemptCount', 0),
    lastError: readNullableString(record, 'lastError'),
    settledAt: readNullableString(record, 'settledAt'),
    createdAt: readString(record, 'createdAt', ''),
  };
}

/** Reads the `data.item` payload of a single-resource response. */
function readItem(result: unknown): ApiRecord {
  const envelope = readApiRecord(result);
  return readApiRecord(envelope.item);
}

/**
 * Reads a list payload from either the Cloud Router list envelope
 * (`data.items` + `data.pageInfo`) or the IAM one (`data.items` + `data.page`,
 * `data.pageSize`, `data.total`).
 */
function readPage<T>(
  result: unknown,
  mapper: (record: ApiRecord) => T,
  fallbackPage: number,
  fallbackPageSize: number,
): CloudRouterInvitePage<T> {
  const envelope = readApiRecord(result);
  const items = Array.isArray(envelope.items)
    ? envelope.items.map((entry) => mapper(readApiRecord(entry)))
    : [];
  const pageInfo = readApiRecord(envelope.pageInfo);
  return {
    items,
    page: readNumber(pageInfo, 'page', readNumber(envelope, 'page', fallbackPage)),
    pageSize: readNumber(pageInfo, 'pageSize', readNumber(envelope, 'pageSize', fallbackPageSize)),
    total: readNumber(pageInfo, 'total', readNumber(envelope, 'total', items.length)),
  };
}

function backendClient() {
  return getSdkworkAppbaseBackendSdkClient();
}

/** Reads the invite program policy. */
export async function fetchCloudRouterInviteSettings(): Promise<CloudRouterInviteSettings> {
  const result = await backendClient().iam.inviteSettings.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load invite settings');
  return toPolicy(readItem(result));
}

/**
 * Updates the invite program policy.
 *
 * Only the supplied fields change: the backend treats this as a merge, so a
 * console that edits one switch cannot silently reset the others.
 */
export async function updateCloudRouterInviteSettings(
  update: CloudRouterInviteSettingsUpdate,
): Promise<CloudRouterInviteSettings> {
  const result = await backendClient().iam.inviteSettings.update(update);
  ensureSdkworkApiSuccess(result, 'Unable to update invite settings');
  return toPolicy(readItem(result));
}

/** Lists issued invite codes. */
export async function listCloudRouterInviteCodes(options: {
  page?: number;
  pageSize?: number;
  status?: string;
  query?: string;
  ownerUserId?: string;
}): Promise<CloudRouterInvitePage<CloudRouterInviteCode>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 20;
  const result = await backendClient().iam.inviteCodes.list({
    page,
    pageSize,
    ...(options.status === undefined ? {} : { status: options.status }),
    ...(options.query === undefined ? {} : { q: options.query }),
    ...(options.ownerUserId === undefined ? {} : { owner_user_id: options.ownerUserId }),
  });
  ensureSdkworkApiSuccess(result, 'Unable to load invite codes');
  return readPage(result, toCode, page, pageSize);
}

/** Issues a new invite code to an owner. */
export async function issueCloudRouterInviteCode(input: {
  ownerUserId: string;
  maxUses?: number;
  expiresAt?: string | null;
  label?: string | null;
}): Promise<CloudRouterInviteCode> {
  const result = await backendClient().iam.inviteCodes.create({
    ownerUserId: input.ownerUserId,
    ...(input.maxUses === undefined ? {} : { maxUses: input.maxUses }),
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
    ...(input.label === undefined ? {} : { label: input.label }),
  });
  ensureSdkworkApiSuccess(result, 'Unable to issue an invite code');
  return toCode(readItem(result));
}

/** Disables, enables, or revokes one invite code. */
export async function changeCloudRouterInviteCodeStatus(
  inviteCodeId: string,
  action: 'enable' | 'disable' | 'revoke',
): Promise<CloudRouterInviteCode> {
  const client = backendClient().iam.inviteCodes;
  const result =
    action === 'enable'
      ? await client.enable(inviteCodeId, {})
      : action === 'disable'
        ? await client.disable(inviteCodeId, {})
        : await client.revoke(inviteCodeId, {});
  ensureSdkworkApiSuccess(result, 'Unable to change the invite code status');
  return toCode(readItem(result));
}

/** Lists incentive rules. */
export async function listCloudRouterInviteRewardRules(options: {
  page?: number;
  pageSize?: number;
  status?: string;
  query?: string;
}): Promise<CloudRouterInvitePage<CloudRouterInviteRewardRule>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 20;
  const result = await backendClient().iam.inviteRewardRules.list({
    page,
    pageSize,
    ...(options.status === undefined ? {} : { status: options.status }),
    ...(options.query === undefined ? {} : { q: options.query }),
  });
  ensureSdkworkApiSuccess(result, 'Unable to load invite reward rules');
  return readPage(result, toRule, page, pageSize);
}

/** Creates an incentive rule. */
export async function createCloudRouterInviteRewardRule(
  input: CloudRouterInviteRewardRuleWrite,
): Promise<CloudRouterInviteRewardRule> {
  const result = await backendClient().iam.inviteRewardRules.create(input);
  ensureSdkworkApiSuccess(result, 'Unable to create the invite reward rule');
  return toRule(readItem(result));
}

/** Updates an incentive rule. */
export async function updateCloudRouterInviteRewardRule(
  rewardRuleId: string,
  input: CloudRouterInviteRewardRuleWrite,
): Promise<CloudRouterInviteRewardRule> {
  const result = await backendClient().iam.inviteRewardRules.update(rewardRuleId, input);
  ensureSdkworkApiSuccess(result, 'Unable to update the invite reward rule');
  return toRule(readItem(result));
}

/** Deletes an incentive rule. */
export async function deleteCloudRouterInviteRewardRule(rewardRuleId: string): Promise<void> {
  const result = await backendClient().iam.inviteRewardRules.delete(rewardRuleId);
  // A `204 No Content` delete resolves to `undefined` (`API_SPEC.md` §15.4); there
  // is no envelope to unwrap, so only a thrown error means the delete failed.
  if (result !== undefined && result !== null) {
    ensureSdkworkApiSuccess(result, 'Unable to delete the invite reward rule');
  }
}

/** Lists the reward grant ledger. */
export async function listCloudRouterInviteRewardGrants(options: {
  page?: number;
  pageSize?: number;
  status?: string;
  beneficiaryUserId?: string;
}): Promise<CloudRouterInvitePage<CloudRouterInviteRewardGrant>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 20;
  const result = await backendClient().iam.inviteRewardGrants.list({
    page,
    pageSize,
    ...(options.status === undefined ? {} : { status: options.status }),
    ...(options.beneficiaryUserId === undefined
      ? {}
      : { beneficiary_user_id: options.beneficiaryUserId }),
  });
  ensureSdkworkApiSuccess(result, 'Unable to load invite reward grants');
  return readPage(result, toGrant, page, pageSize);
}

/** Holds a grant so it is not fulfilled. */
export async function holdCloudRouterInviteRewardGrant(
  rewardGrantId: string,
  reason?: string,
): Promise<CloudRouterInviteRewardGrant> {
  const result = await backendClient().iam.inviteRewardGrants.hold(rewardGrantId, { reason });
  ensureSdkworkApiSuccess(result, 'Unable to hold the invite reward grant');
  return toGrant(readItem(result));
}

/** Reverses a settled grant. */
export async function reverseCloudRouterInviteRewardGrant(
  rewardGrantId: string,
): Promise<CloudRouterInviteRewardGrant> {
  const result = await backendClient().iam.inviteRewardGrants.reverse(rewardGrantId, {});
  ensureSdkworkApiSuccess(result, 'Unable to reverse the invite reward grant');
  return toGrant(readItem(result));
}
