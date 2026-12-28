import {
  isRecord,
  normalizeRechargeSettings,
  normalizeCurrencyCode,
  readRequiredNonNegativeInt64String,
  readRequiredApiItem,
  readRequiredApiItems,
  readString,
  readMediaResource,
  readMediaResourceUrl,
  type CloudRouterMediaResource,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  getCloudRouterBackendSdkClient,
  getSdkworkMembershipBackendSdkClient,
} from '@sdkwork/cloudroutes-pc-commons/sdk-clients';

type BackendMembershipsService = ReturnType<typeof getSdkworkMembershipBackendSdkClient>['memberships'];
type BackendRechargesService = ReturnType<typeof getCloudRouterBackendSdkClient>['recharges'];
type BackendBillingService = ReturnType<typeof getCloudRouterBackendSdkClient>['billing'];
type RechargeSettingsUpdateInput = Parameters<BackendRechargesService['settings']['update']>[0];

export type MembershipsAdminRecord = ApiRecord;

/**
 * Membership catalog classification.
 *
 * `token` is Token Plan compute credit, `community` is circle membership, and
 * `investment` is the angel-investor qualification family.
 */
export type MembershipsAdminCategory = 'token' | 'community' | 'investment';

/**
 * Membership catalog audience.
 *
 * `personal` sells to a single user; `team` sells to an organization and is
 * licensed per seat; `angel` sells an angel-investor qualification to a single
 * user (never a compute membership and never licensed per seat). The audience
 * decides who can buy a plan and what fulfillment issues.
 */
export type MembershipsAdminAudience = 'personal' | 'team' | 'angel' | 'board';

/** Qualification families a plan can grant. */
export type MembershipsAdminQualificationType = 'investor' | 'enterprise' | 'membership' | 'service';

export interface MembershipsAdminCatalogMeta {
  categories: MembershipsAdminCategory[];
  audiences: MembershipsAdminAudience[];
  planStatuses: string[];
  packageStatuses: string[];
  packageGroupStatuses: string[];
  billingCycles: string[];
  benefitTypes: string[];
  qualificationTypes: string[];
  subscriptionStatuses: string[];
}

export interface MembershipsAdminPackageGroup {
  id: string;
  category: MembershipsAdminCategory;
  audience: MembershipsAdminAudience;
  code: string;
  name: string;
  description?: string;
  /** True when the row was auto-provisioned by an external integration. */
  autoProvisioned?: boolean;
  planId?: string;
  billingCycle: string;
  durationDays: number;
  sortWeight: number;
  status: string;
  packageCount: number;
}

/** Qualification program audiences managed by the admin console. */
export type MembershipsAdminProgramAudience = 'angel' | 'board';

/** Enterprise WeChat contact shown on the qualification purchase surface. */
export interface MembershipsAdminProgramContact {
  wecomQrUrl?: string;
  wecomId?: string;
  note?: string;
}

/**
 * One tier with its own headcount cap and joined count.
 *
 * `maxMembers = 0` means no cap for this tier. Counts are per tier, so one full
 * tier never blocks another.
 */
export interface MembershipsAdminProgramTier {
  planId: string;
  planCode: string;
  name: string;
  rank: number;
  maxMembers: number;
  memberCount: number;
}

/** Tenant-scoped qualification program: switch, tiers, and enterprise WeChat contact. */
export interface MembershipsAdminProgram {
  audience: MembershipsAdminProgramAudience;
  enabled: boolean;
  tiers: MembershipsAdminProgramTier[];
  contact: MembershipsAdminProgramContact;
  updatedAt: string;
}

export interface MembershipsAdminProgramTierMutationInput {
  planId: string;
  /** Headcount cap for this tier; 0 leaves it uncapped. */
  maxMembers: number;
}

export interface MembershipsAdminProgramMutationInput {
  enabled: boolean;
  tiers: MembershipsAdminProgramTierMutationInput[];
  /** Omit to keep the saved contact; empty fields clear that channel. */
  contact?: MembershipsAdminProgramContact;
}

export interface MembershipsAdminPackageItem {
  id: string;
  category: MembershipsAdminCategory;
  audience: MembershipsAdminAudience;
  packageNo: string;
  groupId: string;
  planId: string;
  skuId: string;
  name: string;
  priceAmount: string;
  currencyCode: string;
  durationDays: number;
  /** Backend-assigned package external id used by order creation and grants. */
  externalId: string;
  /** Minimum purchasable seat quantity for per-seat team packages. */
  seatMin: number;
  /** Maximum purchasable seat quantity for per-seat team packages. */
  seatMax: number;
  /** Membership points every assigned seat receives per billing period. */
  seatPointsAmount: number;
  /** Purchase recurrence cycle (`once` marks a one-time purchase). */
  billingCycle: string;
  recurrenceCycle: string;
  discount: number;
  status: string;
}

export interface MembershipsAdminPlanItem {
  id: string;
  category: MembershipsAdminCategory;
  audience: MembershipsAdminAudience;
  planNo: string;
  levelCode: string;
  name: string;
  rank: number;
  status: string;
  visibleOnStorefront: boolean;
  benefitCount: number;
  benefits: MembershipsAdminPlanBenefitInput[];
  /**
   * Qualifications the plan grants. These are status/capability grants (for
   * example the angel-investor qualification), not consumable balances.
   */
  qualifications: MembershipsAdminPlanQualificationInput[];
  /**
   * Platform quota gifted with a purchase. `0` means no gift, which is the
   * default for angel plans: buying the plan only buys the qualification.
   */
  giftQuota: number;
  /**
   * Number of non-disabled packages that sell this plan.
   *
   * A plan is only purchasable through packages, so this is its sellable
   * coverage: zero means the plan exists but cannot be bought yet.
   */
  packageCount: number;
  /**
   * Purchase recurrence cycles of the packages that sell this plan, in
   * canonical order (`once` | `day` | `week` | `month` | `quarter` | `year`).
   */
  billingCycles: string[];
  updatedAt: string;
  /** True when the row was auto-provisioned by an external integration. */
  autoProvisioned?: boolean;
}

export interface MembershipsAdminRechargePackageItem {
  id: string;
  packageNo: string;
  name: string;
  skuId: string;
  priceAmount: string;
  currencyCode: string;
  bonusPoints: string;
  discount: number;
  grantAmount: string;
  points: string;
  status: string;
  updatedAt: string;
}

export interface MembershipsAdminRechargePackageMutationInput {
  priceAmount: string;
  currencyCode: string;
  bonusPoints: number;
  discount: number;
  status?: 'active' | 'inactive';
}

export interface MembershipsAdminRechargeSettingsItem {
  baseCurrencyCode: string;
  basePointsPerCny: string;
  currencyToCnyRates: Record<string, string>;
}

export interface MembershipsAdminRechargeSettingsUpdateInput {
  baseCurrencyCode: string;
  basePointsPerCny: string;
  currencyToCnyRates: Record<string, string>;
}

export interface TokenBankAdminExchangeRuleItem {
  id: string;
  sourceAssetType: 'POINTS' | 'CASH';
  targetAssetType: 'POINTS' | 'CASH';
  rate: string;
  status: string;
}

export interface TokenBankAdminExchangeRuleUpdateInput {
  sourceAssetType: 'POINTS' | 'CASH';
  targetAssetType: 'POINTS' | 'CASH';
  rate: string;
}

export interface MembershipsAdminPlanBenefitInput {
  id?: number;
  name: string;
  benefitKey?: string;
  type?: string;
  description?: string;
  icon?: CloudRouterMediaResource;
  usageLimit?: number;
  usedCount?: number;
  claimed?: boolean;
}

export interface MembershipsAdminPlanQualificationInput {
  code: string;
  name: string;
  qualificationType: MembershipsAdminQualificationType;
  description?: string;
  status: 'active' | 'inactive';
}

export interface MembershipsAdminPlanMutationInput {
  category: MembershipsAdminCategory;
  audience: MembershipsAdminAudience;
  code: string;
  name: string;
  rank?: number;
  status?: 'active' | 'inactive' | 'disabled';
  visibleOnStorefront?: boolean;
  benefits?: MembershipsAdminPlanBenefitInput[];
  qualifications?: MembershipsAdminPlanQualificationInput[];
  /** Gifted platform quota; non-negative, `0` means no gift. */
  giftQuota?: number;
}

export interface MembershipsAdminPlanCreateInput {
  category: MembershipsAdminCategory;
  audience: MembershipsAdminAudience;
  code: string;
  name: string;
  rank?: number;
  status?: 'active' | 'inactive' | 'disabled';
  visibleOnStorefront?: boolean;
  benefits?: MembershipsAdminPlanBenefitInput[];
  qualifications?: MembershipsAdminPlanQualificationInput[];
  giftQuota?: number;
}

export interface MembershipsAdminPackageGroupMutationInput {
  category: MembershipsAdminCategory;
  /** Catalog audience; defaults to `personal` when omitted. */
  audience?: MembershipsAdminAudience;
  code: string;
  name: string;
  description?: string;
  billingCycle: string;
  durationDays: number;
  sortWeight?: number;
  status?: 'active' | 'inactive' | 'disabled';
}

export interface MembershipsAdminPackageMutationInput {
  category: MembershipsAdminCategory;
  code: string;
  packageGroupId: string;
  planId: string;
  /**
   * Purchase recurrence cycle. Omitted values fall back to the duration-derived
   * default on the server, which never implies `once`: a one-time purchase must
   * be declared explicitly.
   */
  billingCycle?: string;
  name: string;
  priceAmount: string;
  currencyCode?: string;
  durationDays: number;
  discount: number;
  status?: 'active' | 'inactive' | 'disabled';
}

export interface MembershipsAdminMembersListParams {
  page?: number;
  pageSize?: number;
  userId?: string;
  planId?: string;
  status?: string;
}

export interface MembershipsAdminEntitlementsListParams {
  page?: number;
  pageSize?: number;
  membershipId?: string;
  planId?: string;
  status?: string;
}

export interface MembershipsAdminPackagesListParams {
  page?: number;
  pageSize?: number;
  category?: MembershipsAdminCategory;
  audience?: MembershipsAdminAudience;
  packageGroupId?: string;
  planId?: string;
  status?: string;
}

export interface MembershipsAdminPackageGroupsListParams {
  page?: number;
  pageSize?: number;
  category?: MembershipsAdminCategory;
  audience?: MembershipsAdminAudience;
  status?: string;
}

/**
 * Derived purchase model of a plan.
 *
 * Not stored on the plan: the backend derives it from the plan's sellable
 * package coverage, so the filter can be pushed to the server and stays correct
 * across pagination.
 */
export type MembershipsAdminPurchaseModelFilter = 'subscription' | 'one_time';

export interface MembershipsAdminPlansListParams {
  page?: number;
  pageSize?: number;
  category?: MembershipsAdminCategory;
  audience?: MembershipsAdminAudience;
  purchaseModel?: MembershipsAdminPurchaseModelFilter;
  status?: string;
}

export interface MembershipsAdminRechargePackagesListParams {
  page?: number;
  pageSize?: number;
}

export type MembershipsAdminMemberStatus = 'active' | 'inactive' | 'expired' | 'suspended' | 'cancelled';

export interface MembershipsAdminMemberStatusInput {
  status: MembershipsAdminMemberStatus;
}

export interface MembershipsAdminPageInfo {
  mode: 'offset' | 'cursor';
  page?: number;
  pageSize?: number;
  totalItems?: string;
  totalPages?: number;
  nextCursor?: string | null;
  hasMore?: boolean;
}

export interface MembershipsAdminPage<T> {
  items: T[];
  pageInfo: MembershipsAdminPageInfo;
}

async function backendMembershipsPlansList(params?: Parameters<BackendMembershipsService['plans']['list']>[0]) {
  return getSdkworkMembershipBackendSdkClient().memberships.plans.list(params);
}

async function backendMembershipsPlansCreate(
  body: Parameters<BackendMembershipsService['plans']['create']>[0],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.plans.create(body);
}

async function backendMembershipsPlansUpdate(
  planId: string,
  body: Parameters<BackendMembershipsService['plans']['update']>[1],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.plans.update(
    planId,
    body,
  );
}

async function backendMembershipsPlansDelete(planId: string) {
  return getSdkworkMembershipBackendSdkClient().memberships.plans.delete(planId);
}

async function backendMembershipsPackageGroupsList(params?: Parameters<BackendMembershipsService['packageGroups']['list']>[0]) {
  return getSdkworkMembershipBackendSdkClient().memberships.packageGroups.list(params);
}

async function backendMembershipsPackageGroupsCreate(
  body: Parameters<BackendMembershipsService['packageGroups']['create']>[0],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.packageGroups.create(body);
}

async function backendMembershipsPackageGroupsUpdate(
  packageGroupId: string,
  body: Parameters<BackendMembershipsService['packageGroups']['update']>[1],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.packageGroups.update(
    packageGroupId,
    body,
  );
}

async function backendMembershipsPackageGroupsDelete(
  packageGroupId: string,
) {
  return getSdkworkMembershipBackendSdkClient().memberships.packageGroups.delete(
    packageGroupId,
  );
}

async function backendMembershipsProgramRetrieve(
  audience: MembershipsAdminProgramAudience,
) {
  return getSdkworkMembershipBackendSdkClient().memberships.programs.retrieve(audience);
}

async function backendMembershipsProgramUpdate(
  audience: MembershipsAdminProgramAudience,
  body: Parameters<BackendMembershipsService['programs']['update']>[1],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.programs.update(audience, body);
}

async function backendMembershipsPackagesList(params?: Parameters<BackendMembershipsService['packages']['list']>[0]) {
  return getSdkworkMembershipBackendSdkClient().memberships.packages.list(params);
}

async function backendMembershipsPackagesCreate(
  body: Parameters<BackendMembershipsService['packages']['create']>[0],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.packages.create(body);
}

async function backendMembershipsPackagesUpdate(
  packageId: string,
  body: Parameters<BackendMembershipsService['packages']['update']>[1],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.packages.update(
    packageId,
    body,
  );
}

async function backendMembershipsPackagesDelete(
  packageId: string,
) {
  return getSdkworkMembershipBackendSdkClient().memberships.packages.delete(
    packageId,
  );
}

async function backendMembershipsMembersList(params?: Parameters<BackendMembershipsService['members']['list']>[0]) {
  return getSdkworkMembershipBackendSdkClient().memberships.members.list(params);
}

async function backendMembershipsMembersStatusUpdate(
  membershipId: string,
  body: Parameters<BackendMembershipsService['members']['status']['update']>[1],
) {
  return getSdkworkMembershipBackendSdkClient().memberships.members.status.update(
    membershipId,
    body,
  );
}

async function backendMembershipsEntitlementsList(params?: Parameters<BackendMembershipsService['entitlements']['list']>[0]) {
  return getSdkworkMembershipBackendSdkClient().memberships.entitlements.list(params);
}

async function backendMembershipsCatalogMetaRetrieve() {
  return getSdkworkMembershipBackendSdkClient().memberships.metaCatalog.retrieve();
}

// --- Organization (team) seat management ---------------------------------
//
// An organization usually has far more members than purchased seats, so the
// console licenses seats explicitly instead of treating every member as
// licensed. Every call here names the organization id: the admin surface is a
// tenant-wide ops view and never relies on an organization-scoped session.

/** One organization subscription as the ops surface sees it. */
export interface MembershipsAdminTeamSubscription {
  subscriptionId: string;
  organizationId: string;
  planId: string;
  planName?: string;
  status: string;
  startsAt: string;
  expiresAt: string;
  seatsPurchased: number;
  seatsUsed: number;
  seatsAvailable: number;
  seatPolicy: 'strict' | 'flex_overflow';
  autoAssignSeat: boolean;
  ownerUserId: string;
}

/** One occupied seat assignment (active or suspended). */
export type MembershipsAdminTeamSeatState = 'active' | 'suspended';

/** Effective source claims that support one occupied seat. */
export type MembershipsAdminTeamSeatSource =
  | 'direct'
  | 'dept_auto'
  | 'dept_login'
  | 'external';

export interface MembershipsAdminTeamSeat {
  assignmentId: string;
  userId: string;
  membershipId?: string;
  /** Seat number as a decimal SQL int64 string. */
  seatNo: string;
  assignedAt: string;
  state: MembershipsAdminTeamSeatState;
  memberDisplayName?: string;
  memberName?: string;
  memberUsername?: string;
  memberEmail?: string;
  memberPhone?: string;
  primarySource?: MembershipsAdminTeamSeatSource;
  supportingSources: MembershipsAdminTeamSeatSource[];
  firstSource?: MembershipsAdminTeamSeatSource;
  assignedByUserId?: string;
}

export interface MembershipsAdminTeamSeatPage {
  items: MembershipsAdminTeamSeat[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

function toInt64Number(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toSeatPolicy(value: unknown): 'strict' | 'flex_overflow' {
  return value === 'flex_overflow' ? 'flex_overflow' : 'strict';
}

function toSeatSource(value: unknown): MembershipsAdminTeamSeatSource | undefined {
  return value === 'direct'
    || value === 'dept_auto'
    || value === 'dept_login'
    || value === 'external'
    ? value
    : undefined;
}

function toSeatState(value: unknown): MembershipsAdminTeamSeatState {
  return value === 'suspended' ? 'suspended' : 'active';
}

/** Reads an optional string field, dropping blanks. */
function optionalField(record: ApiRecord, key: string): string | undefined {
  const value = readString(record, key, '').trim();
  return value.length > 0 ? value : undefined;
}

function toMembershipsAdminTeamSubscription(
  item: ApiRecord,
): MembershipsAdminTeamSubscription {
  const seatsPurchased = toInt64Number(item.seatsPurchased, 1);
  const seatsUsed = toInt64Number(item.seatsUsed, 0);
  const planName = optionalField(item, 'planName');
  return {
    subscriptionId: readString(item, 'subscriptionId'),
    organizationId: readString(item, 'organizationId'),
    planId: readString(item, 'planId'),
    ...(planName ? { planName } : {}),
    status: readString(item, 'status'),
    startsAt: readString(item, 'startsAt'),
    expiresAt: readString(item, 'expiresAt'),
    seatsPurchased,
    seatsUsed,
    seatsAvailable: Math.max(0, seatsPurchased - seatsUsed),
    seatPolicy: toSeatPolicy(item.seatPolicy),
    autoAssignSeat: item.autoAssignSeat !== false,
    ownerUserId: readString(item, 'ownerUserId'),
  };
}

function toMembershipsAdminTeamSeat(item: ApiRecord): MembershipsAdminTeamSeat {
  const membershipId = optionalField(item, 'membershipId');
  const memberDisplayName = optionalField(item, 'memberDisplayName');
  const memberName = optionalField(item, 'memberName');
  const memberUsername = optionalField(item, 'memberUsername');
  const memberEmail = optionalField(item, 'memberEmail');
  const memberPhone = optionalField(item, 'memberPhone');
  const primarySource = toSeatSource(item.primarySource);
  const firstSource = toSeatSource(item.firstSource);
  const assignedByUserId = optionalField(item, 'assignedByUserId');
  const supportingSources = Array.isArray(item.supportingSources)
    ? item.supportingSources
        .map((value) => toSeatSource(value))
        .filter((value): value is MembershipsAdminTeamSeatSource => value !== undefined)
    : [];
  return {
    assignmentId: readString(item, 'assignmentId', '').trim(),
    userId: readString(item, 'userId'),
    ...(membershipId ? { membershipId } : {}),
    seatNo: readString(item, 'seatNo'),
    assignedAt: readString(item, 'assignedAt'),
    state: toSeatState(item.state),
    ...(memberDisplayName ? { memberDisplayName } : {}),
    ...(memberName ? { memberName } : {}),
    ...(memberUsername ? { memberUsername } : {}),
    ...(memberEmail ? { memberEmail } : {}),
    ...(memberPhone ? { memberPhone } : {}),
    ...(primarySource ? { primarySource } : {}),
    supportingSources,
    ...(firstSource ? { firstSource } : {}),
    ...(assignedByUserId ? { assignedByUserId } : {}),
  };
}

/** Lists the organization team subscriptions of the tenant. */
export async function fetchMembershipsAdminTeamSubscriptions(params?: {
  q?: string;
  organizationId?: string;
  page?: number;
  pageSize?: number;
}): Promise<MembershipsAdminTeamSubscription[]> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSubscriptions.list({
    ...(params?.q?.trim() ? { q: params.q.trim() } : {}),
    ...(params?.organizationId?.trim() ? { organizationId: params.organizationId.trim() } : {}),
    ...(params?.page ? { page: params.page } : {}),
    ...(params?.pageSize ? { pageSize: params.pageSize } : {}),
  });
  return result.items.map((item) =>
    toMembershipsAdminTeamSubscription(item as unknown as ApiRecord),
  );
}

/** Loads one organization team subscription, or `undefined` when unlicensed. */
export async function fetchMembershipsAdminTeamSubscription(
  organizationId: string,
): Promise<MembershipsAdminTeamSubscription | undefined> {
  const targetOrganizationId = organizationId.trim();
  if (!targetOrganizationId) {
    return undefined;
  }
  const items = await fetchMembershipsAdminTeamSubscriptions({
    organizationId: targetOrganizationId,
    pageSize: 1,
  });
  return items.find((item) => item.organizationId === targetOrganizationId);
}

/** Lists the seat assignments of one organization. */
export async function fetchMembershipsAdminTeamSeats(
  organizationId: string,
  params?: {
    q?: string;
    page?: number;
    pageSize?: number;
    source?: MembershipsAdminTeamSeatSource;
    state?: MembershipsAdminTeamSeatState;
  },
): Promise<MembershipsAdminTeamSeatPage> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 50;
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.list({
    organizationId,
    ...(params?.q?.trim() ? { q: params.q.trim() } : {}),
    ...(params?.source ? { source: params.source } : {}),
    ...(params?.state ? { state: params.state } : {}),
    page,
    pageSize,
  });
  const items = result.items.map((item) =>
    toMembershipsAdminTeamSeat(item as unknown as ApiRecord),
  );
  const totalItems = toInt64Number(result.pageInfo?.totalItems, items.length);
  return {
    items,
    total: totalItems,
    page,
    pageSize,
    hasMore: result.pageInfo?.hasMore === true,
  };
}

/** Assigns one seat to an active organization member. */
export async function assignMembershipsAdminTeamSeat(
  organizationId: string,
  userId: string,
): Promise<MembershipsAdminTeamSeat> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.create({
    organizationId,
    userId,
  });
  return toMembershipsAdminTeamSeat(result as unknown as ApiRecord);
}

/** Releases the seat currently held by one organization member. */
export async function releaseMembershipsAdminTeamSeat(
  organizationId: string,
  userId: string,
): Promise<void> {
  await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.delete(userId, {
    organizationId,
  });
}

/** Updates the seat policy and auto-assign flag of an organization subscription. */
export async function updateMembershipsAdminTeamSeatPolicy(
  organizationId: string,
  input: { seatPolicy: 'strict'; autoAssignSeat: boolean },
): Promise<MembershipsAdminTeamSubscription> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.policy.update({
    organizationId,
    seatPolicy: input.seatPolicy,
    autoAssignSeat: input.autoAssignSeat,
  });
  return toMembershipsAdminTeamSubscription(result as unknown as ApiRecord);
}

/** Revokes seat assignments of members IAM no longer reports as active. */
export async function reconcileMembershipsAdminTeamSeats(
  organizationId: string,
): Promise<{ revokedCount: number; seatsUsed: number; seatsPurchased: number }> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.reconcile({
    organizationId,
  });
  const reconciliation = result as unknown as ApiRecord;
  return {
    revokedCount: toInt64Number(reconciliation.revokedCount),
    seatsUsed: toInt64Number(reconciliation.seatsUsed),
    seatsPurchased: toInt64Number(reconciliation.seatsPurchased),
  };
}

/**
 * Fills every free seat from the organization roster.
 *
 * This is what `autoAssignSeat` means in practice: an organization that bought
 * seats but never assigned them by hand gets them filled from active members,
 * stopping exactly at the purchased count.
 */
export async function allocateMembershipsAdminTeamSeats(
  organizationId: string,
): Promise<MembershipsAdminTeamSeat[]> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.allocate({
    organizationId,
  });
  return result.items.map((item) =>
    toMembershipsAdminTeamSeat(item as unknown as ApiRecord),
  );
}

/** Append-only seat audit entry as the backend exposes it. */
export interface MembershipsAdminTeamSeatAuditEntry {
  id: string;
  action: string;
  outcome: 'success' | 'skipped' | 'failure';
  reason?: string;
  userId?: string;
  actorUserId?: string;
  actorType?: string;
  actorRole?: string;
  actorScope?: string;
  batchId?: string;
  createdAt: string;
  subscriptionId: string;
}

export interface MembershipsAdminTeamSeatAuditPage {
  items: MembershipsAdminTeamSeatAuditEntry[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

function toAuditOutcome(value: unknown): 'success' | 'skipped' | 'failure' {
  return value === 'skipped' || value === 'failure' ? value : 'success';
}

function toMembershipsAdminTeamSeatAuditEntry(
  item: ApiRecord,
): MembershipsAdminTeamSeatAuditEntry {
  const reason = optionalField(item, 'reason');
  const userId = optionalField(item, 'userId');
  const actorUserId = optionalField(item, 'actorUserId');
  const actorType = optionalField(item, 'actorType');
  const actorRole = optionalField(item, 'actorRole');
  const actorScope = optionalField(item, 'actorScope');
  const batchId = optionalField(item, 'batchId');
  return {
    id: readString(item, 'id'),
    action: readString(item, 'action'),
    outcome: toAuditOutcome(item.outcome),
    ...(reason ? { reason } : {}),
    ...(userId ? { userId } : {}),
    ...(actorUserId ? { actorUserId } : {}),
    ...(actorType ? { actorType } : {}),
    ...(actorRole ? { actorRole } : {}),
    ...(actorScope ? { actorScope } : {}),
    ...(batchId ? { batchId } : {}),
    createdAt: readString(item, 'createdAt'),
    subscriptionId: readString(item, 'subscriptionId'),
  };
}

/** Lists the append-only seat change log of one organization. */
export async function fetchMembershipsAdminTeamSeatAudit(
  organizationId: string,
  params?: { page?: number; pageSize?: number },
): Promise<MembershipsAdminTeamSeatAuditPage> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 20;
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatAudit.list({
    organizationId,
    page,
    pageSize,
  });
  const items = result.items.map((item) =>
    toMembershipsAdminTeamSeatAuditEntry(item as unknown as ApiRecord),
  );
  return {
    items,
    total: toInt64Number(result.pageInfo?.totalItems, items.length),
    page,
    pageSize,
    hasMore: result.pageInfo?.hasMore === true,
  };
}

export interface MembershipsAdminTeamBulkReleaseItem {
  userId: string;
  status: 'success' | 'skipped' | 'failed';
  reason?: string;
}

export interface MembershipsAdminTeamBulkReleaseResult {
  batchId: string;
  items: MembershipsAdminTeamBulkReleaseItem[];
  successCount: number;
  skippedCount: number;
  failedCount: number;
  seatsUsed: number;
  seatsPurchased: number;
}

/** Releases up to 200 seats in one idempotent batch with per-member results. */
export async function bulkReleaseMembershipsAdminTeamSeats(
  input: {
    organizationId: string;
    userIds: string[];
    idempotencyKey?: string;
  },
): Promise<MembershipsAdminTeamBulkReleaseResult> {
  const organizationId = input.organizationId.trim();
  if (!organizationId) {
    throw new Error('organizationId is required');
  }
  const userIds = Array.from(
    new Set(input.userIds.map((value) => value.trim()).filter((value) => value.length > 0)),
  );
  if (userIds.length === 0) {
    throw new Error('userIds must contain at least one member');
  }
  if (userIds.length > 200) {
    throw new Error('userIds must not contain more than 200 members');
  }
  const idempotencyKey = input.idempotencyKey?.trim();
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.bulkRelease({
    organizationId,
    userIds,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });
  const record = result as unknown as ApiRecord & { items?: unknown };
  const items = Array.isArray(record.items)
    ? record.items.map((raw) => {
        const item = raw as ApiRecord;
        const status = readString(item, 'status');
        const reason = optionalField(item, 'reason');
        return {
          userId: readString(item, 'userId'),
          status: status === 'skipped' || status === 'failed' ? status : 'success',
          ...(reason ? { reason } : {}),
        } satisfies MembershipsAdminTeamBulkReleaseItem;
      })
    : [];
  return {
    batchId: readString(record, 'batchId'),
    items,
    successCount: toInt64Number(record.successCount),
    skippedCount: toInt64Number(record.skippedCount),
    failedCount: toInt64Number(record.failedCount),
    seatsUsed: toInt64Number(record.seatsUsed),
    seatsPurchased: toInt64Number(record.seatsPurchased),
  };
}

export interface MembershipsAdminTeamSeatExportResult {
  fileName: string;
  csv: string;
  rowCount: number;
  truncated: boolean;
}

/** Exports the filtered seat assignments of one organization as CSV. */
export async function exportMembershipsAdminTeamSeats(
  input: {
    organizationId: string;
    q?: string;
    state?: MembershipsAdminTeamSeatState;
    source?: MembershipsAdminTeamSeatSource;
  },
): Promise<MembershipsAdminTeamSeatExportResult> {
  const organizationId = input.organizationId.trim();
  if (!organizationId) {
    throw new Error('organizationId is required');
  }
  const query = input.q?.trim();
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.export({
    organizationId,
    ...(query ? { q: query } : {}),
    ...(input.state ? { state: input.state } : {}),
    ...(input.source ? { source: input.source } : {}),
  });
  const record = result as unknown as ApiRecord;
  return {
    fileName: readString(record, 'fileName') || 'team-seats.csv',
    csv: readString(record, 'csv'),
    rowCount: toInt64Number(record.rowCount),
    truncated: record.truncated === true,
  };
}

/**
 * Operator input for opening an organization seat subscription.
 *
 * `packageId` names a sellable team token package; the package's own billing
 * term (the same term a paid team purchase uses) determines the subscription
 * period. `requestId` is the idempotency key, so a retry after a timeout
 * returns the subscription already granted.
 */
export interface MembershipsAdminTeamSeatUsage {
  seatId: string;
  points: string;
  requestCount: string;
  totalTokens: string;
  unresolvedSeatRequestCount: string;
}

function readSeatUsageCounter(
  record: ApiRecord,
  key: string,
  message: string,
): string {
  const value = readRequiredNonNegativeInt64String(record, key, message);
  if (BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new Error(message);
  }
  return value;
}

/**
 * Reads the aggregated consumption of one occupied team seat.
 *
 * Usage attribution is owned by CloudRouter (`system.records.summary.retrieve`)
 * and keyed by the membership seat-assignment id exposed on the admin seat row.
 */
export async function fetchMembershipsAdminTeamSeatUsage(
  assignmentId: string,
): Promise<MembershipsAdminTeamSeatUsage> {
  const normalized = requiredMembershipText(assignmentId, 'assignmentId');
  if (normalized.length > 64 || !/^[\x21-\x7E]+$/.test(normalized)) {
    throw new Error('assignmentId must be at most 64 visible ASCII characters');
  }
  const result = await getCloudRouterBackendSdkClient().system.records.summary.retrieve({
    membershipSeatAssignmentId: normalized,
  });
  return normalizeMembershipsAdminTeamSeatUsage(result as unknown as ApiRecord, normalized);
}

const MAX_TEAM_SEAT_USAGE_BATCH_IDS = 100;

/**
 * Reads the aggregated consumption of a bounded set of occupied team seats in
 * one batched CloudRouter read (`records.seatSummaries.list`). The returned
 * rows preserve the requested assignment id order; the list page issues one
 * request independent of the visible seat count.
 */
export async function fetchMembershipsAdminTeamSeatUsages(
  assignmentIds: readonly string[],
): Promise<MembershipsAdminTeamSeatUsage[]> {
  if (!Array.isArray(assignmentIds)) {
    throw new Error('assignmentIds must be an array');
  }
  const normalized: string[] = [];
  for (const raw of assignmentIds) {
    const id = requiredMembershipText(raw, 'assignmentIds');
    if (id.length > 64 || !/^[\x21-\x7E]+$/.test(id)) {
      throw new Error('assignmentIds must contain at most 64 visible ASCII characters');
    }
    if (!normalized.includes(id)) normalized.push(id);
  }
  if (normalized.length === 0) {
    throw new Error('assignmentIds is required');
  }
  if (normalized.length > MAX_TEAM_SEAT_USAGE_BATCH_IDS) {
    throw new Error(`assignmentIds accepts at most ${MAX_TEAM_SEAT_USAGE_BATCH_IDS} ids`);
  }
  const result = await getCloudRouterBackendSdkClient().system.records.seatSummaries.list({
    membershipSeatAssignmentIds: normalized,
  });
  const record = result as unknown as ApiRecord;
  if (!Array.isArray(record.items)) {
    throw new Error('Seat usage summaries are invalid');
  }
  const bySeat = new Map<string, MembershipsAdminTeamSeatUsage>();
  for (const value of record.items) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Seat usage summaries are invalid');
    }
    const item = value as ApiRecord;
    const seatId = readString(item, 'seatId', '').trim();
    if (!normalized.includes(seatId)) {
      throw new Error('Seat usage summary does not match the requested assignment');
    }
    if (bySeat.has(seatId)) {
      throw new Error('Seat usage summary does not match the requested assignment');
    }
    bySeat.set(seatId, normalizeMembershipsAdminTeamSeatUsage(item, seatId));
  }
  if (bySeat.size !== normalized.length) {
    throw new Error('Seat usage summaries are incomplete');
  }
  return normalized.map((seatId) => {
    const usage = bySeat.get(seatId);
    if (usage === undefined) {
      throw new Error('Seat usage summaries are incomplete');
    }
    return usage;
  });
}

function normalizeMembershipsAdminTeamSeatUsage(
  record: ApiRecord,
  expectedSeatId: string,
): MembershipsAdminTeamSeatUsage {
  const seatId = readString(record, 'seatId', '').trim();
  if (seatId !== expectedSeatId) {
    throw new Error('Seat usage summary does not match the requested assignment');
  }
  const points = record.points;
  if (typeof points !== 'string' || !/^[0-9]+(?:\.[0-9]{1,12})?$/.test(points)) {
    throw new Error('Seat usage summary points are invalid');
  }
  return {
    seatId,
    points,
    requestCount: readSeatUsageCounter(record, 'requestCount', 'Seat usage summary request count is invalid'),
    totalTokens: readSeatUsageCounter(record, 'totalTokens', 'Seat usage summary total tokens are invalid'),
    unresolvedSeatRequestCount: readSeatUsageCounter(
      record,
      'unresolvedSeatRequestCount',
      'Seat usage summary unresolved request count is invalid',
    ),
  };
}

export interface MembershipsAdminTeamSeatOverview {
  organizationId: string;
  hasSubscription: boolean;
  managementScope: string;
  inScopeSeatsUsed: number;
  organizationSeatsAvailable: number;
  hasOrganizationPolicy: boolean;
  canManagePolicies: boolean;
  canExport: boolean;
  seatsPurchased: number;
  seatsUsed: number;
  utilization: number | null;
  dataUpdatedAt?: string;
  subscriptionVersion: string;
  subscriptionStatus?: string;
  subscriptionExpiresAt?: string;
  serviceAvailability?: string;
  serviceUnavailableReason?: string;
  allocationBlocked: boolean;
  anomalyCode?: string;
}

function normalizeSeatOverview(source: ApiRecord): MembershipsAdminTeamSeatOverview {
  const dataUpdatedAt = optionalField(source, 'dataUpdatedAt');
  const subscriptionStatus = optionalField(source, 'subscriptionStatus');
  const subscriptionExpiresAt = optionalField(source, 'subscriptionExpiresAt');
  const serviceAvailability = optionalField(source, 'serviceAvailability');
  const serviceUnavailableReason = optionalField(source, 'serviceUnavailableReason');
  const anomalyCode = optionalField(source, 'anomalyCode');
  const rawUtilization = source.utilization;
  const utilization = typeof rawUtilization === 'number' && Number.isFinite(rawUtilization)
    ? rawUtilization
    : null;
  return {
    organizationId: readString(source, 'organizationId', ''),
    hasSubscription: source.hasSubscription === true,
    managementScope: readString(source, 'managementScope', ''),
    inScopeSeatsUsed: toInt64Number(source.inScopeSeatsUsed),
    organizationSeatsAvailable: toInt64Number(source.organizationSeatsAvailable),
    hasOrganizationPolicy: source.hasOrganizationPolicy === true,
    canManagePolicies: source.canManagePolicies === true,
    canExport: source.canExport === true,
    seatsPurchased: toInt64Number(source.seatsPurchased),
    seatsUsed: toInt64Number(source.seatsUsed),
    utilization,
    ...(dataUpdatedAt ? { dataUpdatedAt } : {}),
    subscriptionVersion: readString(source, 'subscriptionVersion', ''),
    ...(subscriptionStatus ? { subscriptionStatus } : {}),
    ...(subscriptionExpiresAt ? { subscriptionExpiresAt } : {}),
    ...(serviceAvailability ? { serviceAvailability } : {}),
    ...(serviceUnavailableReason ? { serviceUnavailableReason } : {}),
    allocationBlocked: source.allocationBlocked === true,
    ...(anomalyCode ? { anomalyCode } : {}),
  };
}

/** Reads the admin seat overview, including availability and anomaly state. */
export async function fetchMembershipsAdminTeamSeatOverview(
  organizationId: string,
): Promise<MembershipsAdminTeamSeatOverview> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatOverview.retrieve({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
  });
  return normalizeSeatOverview(readRequiredApiItem(result, 'Team seat overview could not be loaded'));
}

export interface MembershipsAdminTeamSeatAssignmentHistory {
  assignmentId: string;
  seatNo: string;
  state: 'active' | 'suspended' | 'revoked';
  firstSource?: MembershipsAdminTeamSeatSource;
  assignedAt: string;
  assignedByUserId?: string;
  revokedAt?: string;
  revokedReason?: string;
}

export interface MembershipsAdminTeamSeatSourceClaim {
  claimId: string;
  assignmentId: string;
  sourceType: MembershipsAdminTeamSeatSource;
  policyId?: string;
  departmentId?: string;
  state: 'active' | 'released' | 'revoked';
  createdAt: string;
  closedAt?: string;
  closeReason?: string;
}

export interface MembershipsAdminTeamSeatChangeLogEntry {
  id: string;
  action: string;
  outcome: 'success' | 'skipped' | 'failure';
  reason?: string;
  userId?: string;
  actorUserId?: string;
  actorType?: string;
  actorRole?: string;
  actorScope?: string;
  batchId?: string;
  detail: Record<string, unknown>;
  createdAt: string;
}

export interface MembershipsAdminTeamSeatDetail {
  userId: string;
  firstSource?: MembershipsAdminTeamSeatSource;
  supportingSources: MembershipsAdminTeamSeatSource[];
  supportingCount: number;
  primarySource?: MembershipsAdminTeamSeatSource;
  state?: MembershipsAdminTeamSeatState;
  currentAssignment?: MembershipsAdminTeamSeat;
  assignments: MembershipsAdminTeamSeatAssignmentHistory[];
  sourceClaims: MembershipsAdminTeamSeatSourceClaim[];
  changeLog: MembershipsAdminTeamSeatChangeLogEntry[];
}

function readonlyRecord(value: unknown): ApiRecord {
  return isRecord(value) ? value : {};
}

function optionalHistoryText(record: ApiRecord, key: string): string | undefined {
  return optionalField(record, key);
}

function normalizeSeatDetail(source: ApiRecord): MembershipsAdminTeamSeatDetail {
  const currentAssignment = isRecord(source.currentAssignment)
    ? toMembershipsAdminTeamSeat(source.currentAssignment)
    : undefined;
  const assignments = Array.isArray(source.assignments)
    ? source.assignments.map((raw): MembershipsAdminTeamSeatAssignmentHistory => {
        const item = readonlyRecord(raw);
        const state = readString(item, 'state', 'revoked');
        const firstSource = toSeatSource(item.firstSource);
        const assignedByUserId = optionalHistoryText(item, 'assignedByUserId');
        const revokedAt = optionalHistoryText(item, 'revokedAt');
        const revokedReason = optionalHistoryText(item, 'revokedReason');
        return {
          assignmentId: readString(item, 'assignmentId', ''),
          seatNo: readString(item, 'seatNo', ''),
          state: state === 'active' || state === 'suspended' ? state : 'revoked',
          ...(firstSource ? { firstSource } : {}),
          assignedAt: readString(item, 'assignedAt', ''),
          ...(assignedByUserId ? { assignedByUserId } : {}),
          ...(revokedAt ? { revokedAt } : {}),
          ...(revokedReason ? { revokedReason } : {}),
        };
      })
    : [];
  const sourceClaims = Array.isArray(source.sourceClaims)
    ? source.sourceClaims.map((raw): MembershipsAdminTeamSeatSourceClaim => {
        const item = readonlyRecord(raw);
        const sourceType = toSeatSource(item.sourceType) ?? 'direct';
        const state = readString(item, 'state', 'revoked');
        const policyId = optionalHistoryText(item, 'policyId');
        const departmentId = optionalHistoryText(item, 'departmentId');
        const closedAt = optionalHistoryText(item, 'closedAt');
        const closeReason = optionalHistoryText(item, 'closeReason');
        return {
          claimId: readString(item, 'claimId', ''),
          assignmentId: readString(item, 'assignmentId', ''),
          sourceType,
          ...(policyId ? { policyId } : {}),
          ...(departmentId ? { departmentId } : {}),
          state: state === 'active' || state === 'released' ? state : 'revoked',
          createdAt: readString(item, 'createdAt', ''),
          ...(closedAt ? { closedAt } : {}),
          ...(closeReason ? { closeReason } : {}),
        };
      })
    : [];
  const changeLog = Array.isArray(source.changeLog)
    ? source.changeLog.map((raw): MembershipsAdminTeamSeatChangeLogEntry => {
        const item = readonlyRecord(raw);
        const outcome = readString(item, 'outcome', 'success');
        const normalizedOutcome = outcome === 'skipped' || outcome === 'failure' ? outcome : 'success';
        const reason = optionalHistoryText(item, 'reason');
        const userId = optionalHistoryText(item, 'userId');
        const actorUserId = optionalHistoryText(item, 'actorUserId');
        const actorType = optionalHistoryText(item, 'actorType');
        const actorRole = optionalHistoryText(item, 'actorRole');
        const actorScope = optionalHistoryText(item, 'actorScope');
        const batchId = optionalHistoryText(item, 'batchId');
        return {
          id: readString(item, 'id', ''),
          action: readString(item, 'action', ''),
          outcome: normalizedOutcome,
          ...(reason !== undefined ? { reason } : {}),
          ...(userId !== undefined ? { userId } : {}),
          ...(actorUserId !== undefined ? { actorUserId } : {}),
          ...(actorType !== undefined ? { actorType } : {}),
          ...(actorRole !== undefined ? { actorRole } : {}),
          ...(actorScope !== undefined ? { actorScope } : {}),
          ...(batchId !== undefined ? { batchId } : {}),
          detail: isRecord(item.detail) ? item.detail : {},
          createdAt: readString(item, 'createdAt', ''),
        };
      })
    : [];
  const firstSource = toSeatSource(source.firstSource);
  const primarySource = toSeatSource(source.primarySource);
  const supportingSources = Array.isArray(source.supportingSources)
    ? source.supportingSources
        .map((value) => toSeatSource(value))
        .filter((value): value is MembershipsAdminTeamSeatSource => value !== undefined)
    : [];
  const stateValue = source.state;
  return {
    userId: readString(source, 'userId', ''),
    ...(firstSource ? { firstSource } : {}),
    supportingSources,
    supportingCount: toInt64Number(source.supportingCount, supportingSources.length),
    ...(primarySource ? { primarySource } : {}),
    ...(stateValue === 'active' || stateValue === 'suspended' ? { state: stateValue } : {}),
    ...(currentAssignment ? { currentAssignment } : {}),
    assignments,
    sourceClaims,
    changeLog,
  };
}

/** Loads one member's seat detail, source claims, assignment history and change log. */
export async function fetchMembershipsAdminTeamSeatDetail(
  organizationId: string,
  userId: string,
): Promise<MembershipsAdminTeamSeatDetail> {
  const targetOrganizationId = requiredMembershipText(organizationId, 'organizationId');
  const targetUserId = requiredMembershipText(userId, 'userId');
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.retrieve(
    targetUserId,
    { organizationId: targetOrganizationId },
  );
  return normalizeSeatDetail(readRequiredApiItem(result, 'Team seat detail could not be loaded'));
}

/** Explicitly triggers login/use seat allocation for one organization member. */
export async function triggerMembershipsAdminTeamSeatLogin(
  organizationId: string,
  userId: string,
): Promise<MembershipsAdminTeamSeat> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeats.login({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
    userId: requiredMembershipText(userId, 'userId'),
  });
  return toMembershipsAdminTeamSeat(readRequiredApiItem(result, 'Seat login trigger failed'));
}

export type MembershipsAdminTeamSeatPolicyAllocationType = 'auto' | 'login';

export interface MembershipsAdminTeamSeatPolicy {
  policyId: string;
  departmentId: string;
  allocationType: MembershipsAdminTeamSeatPolicyAllocationType;
  state: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  allocatedCount: number;
  unmetCount: number;
}

export interface MembershipsAdminTeamSeatPolicyPage {
  items: MembershipsAdminTeamSeatPolicy[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

function normalizeTeamSeatPolicy(source: ApiRecord): MembershipsAdminTeamSeatPolicy {
  return {
    policyId: readString(source, 'policyId', ''),
    departmentId: readString(source, 'departmentId', ''),
    allocationType: source.allocationType === 'login' ? 'login' : 'auto',
    state: readString(source, 'state', 'active'),
    createdByUserId: readString(source, 'createdByUserId', ''),
    createdAt: readString(source, 'createdAt', ''),
    updatedAt: readString(source, 'updatedAt', ''),
    allocatedCount: toInt64Number(source.allocatedCount),
    unmetCount: toInt64Number(source.unmetCount),
  };
}

function requireAllocationType(value: unknown): MembershipsAdminTeamSeatPolicyAllocationType {
  if (value === 'auto' || value === 'login') return value;
  throw new Error('allocationType must be auto or login');
}

/** Lists the department allocation policies of one organization seat pool. */
export async function fetchMembershipsAdminTeamSeatPolicies(
  organizationId: string,
  params?: { page?: number; pageSize?: number },
): Promise<MembershipsAdminTeamSeatPolicyPage> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 20;
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatPolicies.list({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
    page,
    pageSize,
  });
  const items = result.items.map((item) =>
    normalizeTeamSeatPolicy(item as unknown as ApiRecord),
  );
  return {
    items,
    total: toInt64Number(result.pageInfo?.totalItems, items.length),
    page,
    pageSize,
    hasMore: result.pageInfo?.hasMore === true,
  };
}

/** Creates one department allocation policy. */
export async function createMembershipsAdminTeamSeatPolicy(
  organizationId: string,
  departmentId: string,
  allocationType: MembershipsAdminTeamSeatPolicyAllocationType,
): Promise<MembershipsAdminTeamSeatPolicy> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatPolicies.create({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
    departmentId: requiredMembershipText(departmentId, 'departmentId'),
    allocationType: requireAllocationType(allocationType),
  });
  return normalizeTeamSeatPolicy(readRequiredApiItem(result, 'Team seat policy could not be created'));
}

/** Changes the allocation type of one department policy. */
export async function updateMembershipsAdminTeamSeatPolicyAllocation(
  organizationId: string,
  policyId: string,
  allocationType: MembershipsAdminTeamSeatPolicyAllocationType,
): Promise<MembershipsAdminTeamSeatPolicy> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatPolicies.update(
    requiredMembershipText(policyId, 'policyId'),
    {
      organizationId: requiredMembershipText(organizationId, 'organizationId'),
      allocationType: requireAllocationType(allocationType),
    },
  );
  return normalizeTeamSeatPolicy(readRequiredApiItem(result, 'Team seat policy could not be updated'));
}

export interface MembershipsAdminTeamSeatPolicyDeleteResult {
  policyId: string;
  releasedCount: number;
  retainedCount: number;
  convertedToDirectCount: number;
  seatsUsed: number;
  seatsPurchased: number;
}

/** Deletes one department policy and returns the release/retain outcome counts. */
export async function deleteMembershipsAdminTeamSeatPolicy(
  organizationId: string,
  policyId: string,
  keepAssigned: boolean,
): Promise<MembershipsAdminTeamSeatPolicyDeleteResult> {
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatPolicyDisposition.delete(
    requiredMembershipText(policyId, 'policyId'),
    {
      organizationId: requiredMembershipText(organizationId, 'organizationId'),
      keepAssigned,
    },
  );
  const record = readRequiredApiItem(result, 'Team seat policy could not be deleted');
  return {
    policyId: readString(record, 'policyId', policyId),
    releasedCount: toInt64Number(record.releasedCount),
    retainedCount: toInt64Number(record.retainedCount),
    convertedToDirectCount: toInt64Number(record.convertedToDirectCount),
    seatsUsed: toInt64Number(record.seatsUsed),
    seatsPurchased: toInt64Number(record.seatsPurchased),
  };
}

export interface MembershipsAdminTeamSeatUnmetCandidate {
  policyId: string;
  departmentId: string;
  allocationType: 'auto';
  userId: string;
  memberDepartmentId: string;
  reason: 'capacity_exhausted';
}

export interface MembershipsAdminTeamSeatUnmetCandidatePage {
  items: MembershipsAdminTeamSeatUnmetCandidate[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/** Lists covered eligible members an automatic policy could not seat. */
export async function fetchMembershipsAdminTeamSeatUnmetCandidates(
  organizationId: string,
  params?: { page?: number; pageSize?: number; policyId?: string },
): Promise<MembershipsAdminTeamSeatUnmetCandidatePage> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 20;
  const policyId = params?.policyId?.trim();
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatUnmetCandidates.list({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
    page,
    pageSize,
    ...(policyId ? { policyId } : {}),
  });
  const items = result.items.map((raw): MembershipsAdminTeamSeatUnmetCandidate => {
    const item = raw as unknown as ApiRecord;
    return {
      policyId: readString(item, 'policyId', ''),
      departmentId: readString(item, 'departmentId', ''),
      allocationType: 'auto',
      userId: readString(item, 'userId', ''),
      memberDepartmentId: readString(item, 'memberDepartmentId', ''),
      reason: 'capacity_exhausted',
    };
  });
  return {
    items,
    total: toInt64Number(result.pageInfo?.totalItems, items.length),
    page,
    pageSize,
    hasMore: result.pageInfo?.hasMore === true,
  };
}

export interface MembershipsAdminTeamSeatBlacklistEntry {
  userId: string;
  reason?: string;
  state: string;
  addedByUserId: string;
  addedAt: string;
}

export interface MembershipsAdminTeamSeatBlacklistPage {
  items: MembershipsAdminTeamSeatBlacklistEntry[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

function normalizeTeamSeatBlacklistEntry(source: ApiRecord): MembershipsAdminTeamSeatBlacklistEntry {
  const reason = optionalField(source, 'reason');
  return {
    userId: readString(source, 'userId', ''),
    ...(reason ? { reason } : {}),
    state: readString(source, 'state', 'active'),
    addedByUserId: readString(source, 'addedByUserId', ''),
    addedAt: readString(source, 'addedAt', ''),
  };
}

/** Lists the active member blacklist of one organization seat pool. */
export async function fetchMembershipsAdminTeamSeatBlacklist(
  organizationId: string,
  params?: { page?: number; pageSize?: number },
): Promise<MembershipsAdminTeamSeatBlacklistPage> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 20;
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatBlacklist.list({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
    page,
    pageSize,
  });
  const items = result.items.map((item) =>
    normalizeTeamSeatBlacklistEntry(item as unknown as ApiRecord),
  );
  return {
    items,
    total: toInt64Number(result.pageInfo?.totalItems, items.length),
    page,
    pageSize,
    hasMore: result.pageInfo?.hasMore === true,
  };
}

/** Adds one organization member to the seat blacklist and revokes their grants. */
export async function addMembershipsAdminTeamSeatBlacklist(
  organizationId: string,
  userId: string,
  reason?: string,
): Promise<MembershipsAdminTeamSeatBlacklistEntry> {
  const normalizedReason = reason?.trim();
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSeatBlacklist.create({
    organizationId: requiredMembershipText(organizationId, 'organizationId'),
    userId: requiredMembershipText(userId, 'userId'),
    ...(normalizedReason ? { reason: normalizedReason } : {}),
  });
  return normalizeTeamSeatBlacklistEntry(readRequiredApiItem(result, 'Seat blacklist entry could not be created'));
}

/** Removes one member from the seat blacklist. */
export async function removeMembershipsAdminTeamSeatBlacklist(
  organizationId: string,
  userId: string,
): Promise<void> {
  await getSdkworkMembershipBackendSdkClient().memberships.teamSeatBlacklist.delete(
    requiredMembershipText(userId, 'userId'),
    { organizationId: requiredMembershipText(organizationId, 'organizationId') },
  );
}

export interface MembershipsAdminTeamSubscriptionGrantInput {
  organizationId: string;
  packageId: string;
  seats: number;
  extendExisting: boolean;
  reason?: string;
  requestId: string;
}

/**
 * Opens or extends an organization (team) seat subscription.
 *
 * This is the operator provisioning path: no order and no payment are created,
 * and the subscription uses the selected package's own billing term and the
 * same lifecycle as a paid team purchase.
 */
export async function grantMembershipsAdminTeamSubscription(
  input: MembershipsAdminTeamSubscriptionGrantInput,
): Promise<MembershipsAdminTeamSubscription> {
  const organizationId = input.organizationId.trim();
  if (!organizationId) {
    throw new Error('organizationId is required');
  }
  // Package ids are int64 on the wire; keep the decimal string end to end so an
  // id past 2^53 never rounds through a JavaScript number.
  const packageId = input.packageId.trim();
  if (!/^[1-9][0-9]*$/.test(packageId)) {
    throw new Error('packageId must be a positive int64 decimal string');
  }
  const seats = requiredPositiveInteger(input.seats, 'seats');
  if (seats > 10_000) {
    throw new Error('seats must not exceed 10000');
  }
  const requestId = input.requestId.trim();
  if (!requestId) {
    throw new Error('requestId is required');
  }
  const result = await getSdkworkMembershipBackendSdkClient().memberships.teamSubscriptions.grant({
    organizationId,
    packageId,
    seats: String(seats),
    extendExisting: input.extendExisting,
    ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
    idempotencyKey: requestId,
  });
  return toMembershipsAdminTeamSubscription(result as unknown as ApiRecord);
}

/**
 * Operator input for expanding a running organization seat subscription.
 *
 * `seats` is the number of ADDITIONAL seats. The operator expansion path has no
 * order or payment (like the grant path) and applies the same prorated
 * current-cycle team-Credit obligation the paid `add_seats` action records.
 * `requestId` is the idempotency key, so a retry returns the subscription
 * already expanded.
 */
export interface MembershipsAdminTeamSubscriptionExpandSeatsInput {
  organizationId: string;
  seats: number;
  reason?: string;
  requestId: string;
}

/**
 * Expands a running organization (team) seat subscription without an order.
 *
 * Added seats increase the licensed pool immediately and contribute a
 * prorated share of the current cycle's team Credits. A replay with the same
 * `requestId` never adds seats or issues Credits twice.
 */
export async function expandMembershipsAdminTeamSubscriptionSeats(
  input: MembershipsAdminTeamSubscriptionExpandSeatsInput,
): Promise<MembershipsAdminTeamSubscription> {
  const organizationId = input.organizationId.trim();
  if (!organizationId) {
    throw new Error('organizationId is required');
  }
  const seats = requiredPositiveInteger(input.seats, 'seats');
  if (seats > 10_000) {
    throw new Error('seats must not exceed 10000');
  }
  const requestId = input.requestId.trim();
  if (!requestId) {
    throw new Error('requestId is required');
  }
  const result =
    await getSdkworkMembershipBackendSdkClient().memberships.teamSubscriptions.expandSeats({
      organizationId,
      seats: String(seats),
      ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
      idempotencyKey: requestId,
    });
  return toMembershipsAdminTeamSubscription(result as unknown as ApiRecord);
}

async function backendMembershipsRechargePackagesList(params?: Parameters<BackendRechargesService['packages']['list']>[0]) {
  return getCloudRouterBackendSdkClient().recharges.packages.list(params);
}

async function backendMembershipsRechargePackagesCreate(
  body: Parameters<BackendRechargesService['packages']['create']>[0],
) {
  return getCloudRouterBackendSdkClient().recharges.packages.create(body);
}

async function backendMembershipsRechargePackagesUpdate(
  packageId: string,
  body: Parameters<BackendRechargesService['packages']['update']>[1],
) {
  return getCloudRouterBackendSdkClient().recharges.packages.update(
    packageId,
    body,
  );
}

async function backendMembershipsRechargePackagesDelete(
  packageId: string,
) {
  return getCloudRouterBackendSdkClient().recharges.packages.delete(
    packageId,
  );
}

async function backendMembershipsRechargeSettingsRetrieve() {
  return getCloudRouterBackendSdkClient().recharges.settings.retrieve();
}

async function backendMembershipsRechargeSettingsUpdate(
  body: Parameters<BackendRechargesService['settings']['update']>[0],
) {
  return getCloudRouterBackendSdkClient().recharges.settings.update(body);
}

async function backendMembershipsExchangeRulesList(params?: Parameters<BackendBillingService['exchangeRules']['list']>[0]) {
  return getCloudRouterBackendSdkClient().billing.exchangeRules.list(params);
}

async function backendMembershipsExchangeRulesUpdate(
  body: Parameters<BackendBillingService['exchangeRules']['update']>[0],
) {
  return getCloudRouterBackendSdkClient().billing.exchangeRules.update(body);
}

export async function fetchMembershipAdminPackageGroups(
  params: MembershipsAdminPackageGroupsListParams,
): Promise<MembershipsAdminPage<MembershipsAdminPackageGroup>> {
  const result = await backendMembershipsPackageGroupsList({
    page: requiredListPage(params.page),
    pageSize: requiredListPageSize(params.pageSize),
    category: params.category,
    audience: params.audience,
    status: params.status,
  });
  return {
    items: readRequiredApiItems(result, 'Membership package groups could not be loaded')
      .map(normalizeAdminPackageGroup),
    pageInfo: result.pageInfo,
  };
}

export async function createMembershipAdminPackageGroup(
  input: MembershipsAdminPackageGroupMutationInput,
): Promise<MembershipsAdminPackageGroup> {
  const result = await backendMembershipsPackageGroupsCreate(
    buildPackageGroupMutationRequest(input),
  );
  return normalizeAdminPackageGroup(readRequiredApiItem(result, 'Membership package group could not be created'));
}

export async function updateMembershipAdminPackageGroup(
  packageGroupId: string,
  input: MembershipsAdminPackageGroupMutationInput,
): Promise<MembershipsAdminPackageGroup> {
  const result = await backendMembershipsPackageGroupsUpdate(
    requiredMembershipText(packageGroupId, 'packageGroupId'),
    buildPackageGroupMutationRequest(input),
  );
  return normalizeAdminPackageGroup(readRequiredApiItem(result, 'Membership package group could not be updated'));
}

export async function deleteMembershipAdminPackageGroup(packageGroupId: string): Promise<void> {
  await backendMembershipsPackageGroupsDelete(
    requiredMembershipText(packageGroupId, 'packageGroupId'),
  );
}

export async function fetchMembershipAdminProgram(
  audience: MembershipsAdminProgramAudience,
): Promise<MembershipsAdminProgram> {
  const result = await backendMembershipsProgramRetrieve(audience);
  return normalizeAdminProgram(
    readRequiredApiItem(result, 'Membership program could not be loaded'),
  );
}

export async function updateMembershipAdminProgram(
  audience: MembershipsAdminProgramAudience,
  input: MembershipsAdminProgramMutationInput,
): Promise<MembershipsAdminProgram> {
  const result = await backendMembershipsProgramUpdate(audience, {
    enabled: input.enabled,
    tiers: input.tiers.map((tier) => ({
      planId: requiredMembershipText(tier.planId, 'planId'),
      maxMembers: requiredNonNegativeInt64String(tier.maxMembers, 'maxMembers'),
    })),
    ...(input.contact
      ? {
        contact: {
          wecomQrUrl: input.contact.wecomQrUrl ?? '',
          wecomId: input.contact.wecomId ?? '',
          note: input.contact.note ?? '',
        },
      }
      : {}),
  });
  return normalizeAdminProgram(
    readRequiredApiItem(result, 'Membership program could not be updated'),
  );
}

export async function fetchMembershipAdminPackages(
  params: MembershipsAdminPackagesListParams,
): Promise<MembershipsAdminPage<MembershipsAdminPackageItem>> {
  const result = await backendMembershipsPackagesList({
    page: requiredListPage(params.page),
    pageSize: requiredListPageSize(params.pageSize),
    category: params.category,
    audience: params.audience,
    packageGroupId: params.packageGroupId,
    planId: params.planId,
    status: params.status,
  });
  return {
    items: readRequiredApiItems(result, 'Membership packages could not be loaded').map(normalizeAdminPackage),
    pageInfo: result.pageInfo,
  };
}

export async function createMembershipAdminPackage(
  input: MembershipsAdminPackageMutationInput,
): Promise<MembershipsAdminPackageItem> {
  const result = await backendMembershipsPackagesCreate(
    buildPackageMutationRequest(input),
  );
  return normalizeAdminPackage(readRequiredApiItem(result, 'Membership package could not be created'));
}

export async function updateMembershipAdminPackage(
  packageId: string,
  input: MembershipsAdminPackageMutationInput,
): Promise<MembershipsAdminPackageItem> {
  const result = await backendMembershipsPackagesUpdate(
    requiredMembershipText(packageId, 'packageId'),
    buildPackageMutationRequest(input),
  );
  return normalizeAdminPackage(readRequiredApiItem(result, 'Membership package could not be updated'));
}

export async function deleteMembershipAdminPackage(packageId: string): Promise<void> {
  await backendMembershipsPackagesDelete(
    requiredMembershipText(packageId, 'packageId'),
  );
}

/** Pack the SDK's unwrapped array/page into an ordinary paged result for the view. */
export async function fetchMembershipAdminPlans(
  params: MembershipsAdminPlansListParams,
): Promise<MembershipsAdminPage<MembershipsAdminPlanItem>> {
  const result = await backendMembershipsPlansList({
    page: requiredListPage(params.page),
    pageSize: requiredListPageSize(params.pageSize),
    category: params.category,
    audience: params.audience,
    purchaseModel: params.purchaseModel,
    status: params.status,
  });
  return {
    items: readRequiredApiItems(result, 'Membership plans could not be loaded').map(normalizeAdminPlan),
    pageInfo: isRecord(result) && isRecord(result.pageInfo)
      ? result.pageInfo as unknown as MembershipsAdminPageInfo
      : {
          mode: 'offset',
          page: requiredListPage(params.page),
          pageSize: requiredListPageSize(params.pageSize),
        },
  };
}

export async function createMembershipAdminPlan(input: MembershipsAdminPlanCreateInput): Promise<MembershipsAdminPlanItem> {
  const result = await backendMembershipsPlansCreate(
    buildPlanMutationRequest(input),
  );
  return normalizeAdminPlan(readRequiredApiItem(result, 'Membership plan could not be created'));
}

export async function updateMembershipAdminPlan(
  planId: string,
  input: MembershipsAdminPlanMutationInput,
): Promise<MembershipsAdminPlanItem> {
  const result = await backendMembershipsPlansUpdate(
    requiredMembershipText(planId, 'planId'),
    buildPlanMutationRequest(input),
  );
  return normalizeAdminPlan(readRequiredApiItem(result, 'Membership plan could not be updated'));
}

/**
 * Disables a membership plan.
 *
 * The backend delete operation is a soft delete: the plan row moves to
 * `disabled` and stops selling, while historical subscriptions keep resolving
 * their plan. Admin surfaces label it as "Stop selling", never as a hard
 * delete.
 */
export async function disableMembershipAdminPlan(planId: string): Promise<void> {
  await backendMembershipsPlansDelete(
    requiredMembershipText(planId, 'planId'),
  );
}

export async function fetchMembershipAdminMembers(
  params: MembershipsAdminMembersListParams = {},
): Promise<MembershipsAdminPage<MembershipsAdminRecord>> {
  const result = await backendMembershipsMembersList({
    page: requiredListPage(params.page),
    pageSize: requiredListPageSize(params.pageSize),
    userId: params.userId,
    planId: params.planId,
    status: params.status,
  });
  return {
    items: readRequiredApiItems(result, 'Members could not be loaded') as MembershipsAdminRecord[],
    pageInfo: result.pageInfo,
  };
}

export async function updateMembershipAdminMemberStatus(
  membershipId: string,
  input: MembershipsAdminMemberStatusInput,
): Promise<MembershipsAdminRecord> {
  const result = await backendMembershipsMembersStatusUpdate(
    requiredMembershipText(membershipId, 'membershipId'),
    { status: requiredMembershipMemberStatus(input.status) },
  );
  return readRequiredApiItem(result, 'Membership status could not be updated');
}

export async function fetchMembershipAdminEntitlements(
  params: MembershipsAdminEntitlementsListParams = {},
): Promise<MembershipsAdminPage<MembershipsAdminRecord>> {
  const result = await backendMembershipsEntitlementsList({
    page: requiredListPage(params.page),
    pageSize: requiredListPageSize(params.pageSize),
    membershipId: params.membershipId,
    planId: params.planId,
    status: params.status,
  });
  return {
    items: readRequiredApiItems(result, 'Entitlements could not be loaded') as MembershipsAdminRecord[],
    pageInfo: result.pageInfo,
  };
}

export async function fetchMembershipAdminCatalogMeta(): Promise<MembershipsAdminCatalogMeta> {
  const result = await backendMembershipsCatalogMetaRetrieve();
  const item = readRequiredApiItem(result, 'Membership catalog meta could not be loaded') as ApiRecord;
  return {
    categories: readCategoryArray(item, 'categories'),
    audiences: readAudienceArray(item, 'audiences'),
    planStatuses: readStringArray(item, 'planStatuses'),
    packageStatuses: readStringArray(item, 'packageStatuses'),
    packageGroupStatuses: readStringArray(item, 'packageGroupStatuses'),
    billingCycles: readStringArray(item, 'billingCycles'),
    benefitTypes: readStringArray(item, 'benefitTypes'),
    qualificationTypes: readStringArray(item, 'qualificationTypes')
      .filter((value): value is MembershipsAdminQualificationType => (
        value === 'investor'
        || value === 'enterprise'
        || value === 'membership'
        || value === 'service'
      )),
    subscriptionStatuses: readStringArray(item, 'subscriptionStatuses'),
  };
}

export async function fetchMembershipAdminRechargePackages(
  params: MembershipsAdminRechargePackagesListParams = {},
): Promise<MembershipsAdminPage<MembershipsAdminRechargePackageItem>> {
  const result = await backendMembershipsRechargePackagesList({
    page: requiredListPage(params.page),
    pageSize: requiredListPageSize(params.pageSize),
  });
  return {
    items: readRequiredApiItems(result, 'Recharge packages could not be loaded').map(normalizeAdminRechargePackage),
    pageInfo: result.pageInfo,
  };
}

export async function createMembershipAdminRechargePackage(
  input: MembershipsAdminRechargePackageMutationInput,
): Promise<MembershipsAdminRechargePackageItem> {
  const result = await backendMembershipsRechargePackagesCreate(
    buildRechargePackageMutationRequest(input),
  );
  return normalizeAdminRechargePackage(readRequiredApiItem(result, 'Recharge package could not be created'));
}

export async function updateMembershipAdminRechargePackage(
  packageId: string,
  input: MembershipsAdminRechargePackageMutationInput,
): Promise<MembershipsAdminRechargePackageItem> {
  const result = await backendMembershipsRechargePackagesUpdate(
    requiredMembershipText(packageId, 'packageId'),
    buildRechargePackageMutationRequest(input),
  );
  return normalizeAdminRechargePackage(readRequiredApiItem(result, 'Recharge package could not be updated'));
}

export async function deleteMembershipAdminRechargePackage(packageId: string): Promise<void> {
  await backendMembershipsRechargePackagesDelete(
    requiredMembershipText(packageId, 'packageId'),
  );
}

export async function fetchMembershipAdminRechargeSettings(): Promise<MembershipsAdminRechargeSettingsItem> {
  const result = await backendMembershipsRechargeSettingsRetrieve();
  return normalizeAdminRechargeSettings(readRequiredApiItem(result, 'Recharge settings could not be loaded'));
}

export async function updateMembershipAdminRechargeSettings(
  input: MembershipsAdminRechargeSettingsUpdateInput,
): Promise<MembershipsAdminRechargeSettingsItem> {
  const result = await backendMembershipsRechargeSettingsUpdate(
    buildRechargeSettingsUpdateRequest(input),
  );
  return normalizeAdminRechargeSettings(readRequiredApiItem(result, 'Recharge settings could not be updated'));
}

export async function fetchMembershipAdminExchangeRules(
  params: { sourceAssetType?: string; targetAssetType?: string } = {},
): Promise<TokenBankAdminExchangeRuleItem[]> {
  const result = await backendMembershipsExchangeRulesList({
    page: requiredListPage(1),
    pageSize: requiredListPageSize(200),
    sourceAssetType: params.sourceAssetType,
    targetAssetType: params.targetAssetType,
  });
  return readRequiredApiItems(result, 'Exchange rules could not be loaded').map(normalizeAdminExchangeRule);
}

export async function updateMembershipAdminExchangeRule(
  input: TokenBankAdminExchangeRuleUpdateInput,
): Promise<TokenBankAdminExchangeRuleItem> {
  const result = await backendMembershipsExchangeRulesUpdate({
    sourceAssetType: input.sourceAssetType,
    targetAssetType: input.targetAssetType,
    rate: normalizeExchangeRateText(input.rate),
  });
  return normalizeAdminExchangeRule(readRequiredApiItem(result, 'Exchange rule could not be updated'));
}

function normalizeAdminPackage(value: unknown): MembershipsAdminPackageItem {
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const code = requireRecordString(item, 'code', 'Membership package code is required');
  const durationDays = readNumber(item, 'durationDays', 30);
  const recurrenceCycle = readString(item, 'billingCycle').trim()
    || readString(item, 'recurrenceCycle').trim()
    || inferAdminBillingCycle(durationDays);
  return {
    id: requireRecordString(item, 'id', 'Membership package id is required'),
    category: readAdminCategory(item),
    audience: readAdminAudience(item),
    packageNo: code,
    groupId: requireRecordString(item, 'packageGroupId', 'Membership package group id is required'),
    planId: requireRecordString(item, 'planId', 'Membership package plan id is required'),
    skuId: readString(item, 'skuId').trim(),
    name: requireRecordString(item, 'name', 'Membership package name is required'),
    priceAmount: readString(item, 'priceAmount').trim() || '0',
    currencyCode: readString(item, 'currencyCode').trim() || 'CNY',
    durationDays,
    externalId: readRequiredNonNegativeInt64String(
      item,
      'externalId',
      'Membership package external id is required',
    ),
    seatMin: Math.max(1, readNumber(item, 'seatMin', 1)),
    seatMax: Math.max(readNumber(item, 'seatMin', 1), readNumber(item, 'seatMax', 500)),
    seatPointsAmount: Math.max(0, readNumber(item, 'seatPointsAmount', 0)),
    billingCycle: recurrenceCycle,
    recurrenceCycle,
    discount: readNumber(item, 'discount', 100),
    status: readString(item, 'status') || 'active',
  };
}

function normalizeAdminPackageGroup(value: unknown): MembershipsAdminPackageGroup {
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const code = requireRecordString(item, 'code', 'Membership package group code is required');
  const billingCycle = readString(item, 'billingCycle').trim();
  const durationDays = readNumber(item, 'durationDays', inferDurationFromBillingCycle(billingCycle));
  const description = readString(item, 'description').trim() || undefined;
  return {
    id: requireRecordString(item, 'id', 'Membership package group id is required'),
    category: readAdminCategory(item),
    audience: readAdminAudience(item),
    code,
    name: requireRecordString(item, 'name', 'Membership package group name is required'),
    description,
    autoProvisioned: isAutoProvisionedDescription(description),
    planId: readString(item, 'planId').trim() || undefined,
    billingCycle: billingCycle || inferAdminBillingCycle(durationDays),
    durationDays,
    sortWeight: readNumber(item, 'sortWeight', 0),
    status: readString(item, 'status').trim() || 'active',
    packageCount: readNumber(item, 'packageCount', 0),
  };
}

function normalizeAdminProgram(value: unknown): MembershipsAdminProgram {
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const tiers = Array.isArray(item.tiers) ? item.tiers : [];
  const contact = isRecord(item.contact) ? item.contact as ApiRecord : {} as ApiRecord;
  const wecomQrUrl = readString(contact, 'wecomQrUrl').trim();
  const wecomId = readString(contact, 'wecomId').trim();
  const note = readString(contact, 'note').trim();
  return {
    audience: readString(item, 'audience').trim() === 'board' ? 'board' : 'angel',
    enabled: item.enabled === true,
    tiers: tiers
      .filter((tier): tier is ApiRecord => isRecord(tier))
      .map((tier) => ({
        planId: readString(tier, 'planId').trim(),
        planCode: readString(tier, 'planCode').trim(),
        name: readString(tier, 'name').trim(),
        rank: readNumber(tier, 'rank', 0),
        maxMembers: readNonNegativeNumber(tier, 'maxMembers', 0),
        memberCount: readNonNegativeNumber(tier, 'memberCount', 0),
      }))
      .filter((tier) => tier.planId.length > 0)
      .sort((left, right) => left.rank - right.rank || left.planId.localeCompare(right.planId)),
    contact: {
      ...(wecomQrUrl ? { wecomQrUrl } : {}),
      ...(wecomId ? { wecomId } : {}),
      ...(note ? { note } : {}),
    },
    updatedAt: readString(item, 'updatedAt').trim(),
  };
}

function normalizeAdminRechargePackage(value: unknown): MembershipsAdminRechargePackageItem {
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const id = requireRecordString(item, 'id', 'Recharge package id is required');
  const bonusPoints = readRequiredNonNegativeInt64String(
    item,
    'bonusPoints',
    'Recharge package bonus points are required',
  );
  const grantAmount = readRequiredNonNegativeInt64String(
    item,
    'grantAmount',
    'Recharge package grant amount is required',
  );
  return {
    id,
    packageNo: readString(item, 'packageNo').trim() || id,
    name: readString(item, 'name').trim() || id,
    skuId: readString(item, 'skuId').trim(),
    priceAmount: readString(item, 'priceAmount').trim() || '0',
    currencyCode: readString(item, 'currencyCode').trim() || 'CNY',
    bonusPoints,
    discount: readNumber(item, 'discount', 100),
    grantAmount,
    points: readRequiredNonNegativeInt64String(item, 'points', 'Recharge package points are required'),
    status: readString(item, 'status').trim() || 'active',
    updatedAt: readString(item, 'updatedAt').trim(),
  };
}

function normalizeAdminRechargeSettings(value: unknown): MembershipsAdminRechargeSettingsItem {
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const currencyToCnyRates = readRecord(item, 'currencyToCnyRates');
  return normalizeRechargeSettings({
    baseCurrencyCode: readString(item, 'baseCurrencyCode').trim() || 'CNY',
    basePointsPerCny: readString(item, 'basePointsPerCny').trim() || '10',
    currencyToCnyRates: Object.fromEntries(
      Object.entries(currencyToCnyRates).map(([currencyCode, rate]) => [currencyCode, String(rate ?? '')]),
    ),
  });
}

function normalizeAdminExchangeRule(value: unknown): TokenBankAdminExchangeRuleItem {
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const readAssetType = (key: string): 'POINTS' | 'CASH' => (
    readString(item, key).trim().toUpperCase() === 'CASH' ? 'CASH' : 'POINTS'
  );
  return {
    id: requireRecordString(item, 'id', 'Exchange rule id is required'),
    sourceAssetType: readAssetType('sourceAssetType'),
    targetAssetType: readAssetType('targetAssetType'),
    rate: readString(item, 'rate').trim(),
    status: readString(item, 'status').trim() || 'active',
  };
}

function normalizeExchangeRateText(value: string | undefined): string {
  const normalized = requiredMembershipText(value, 'rate');
  if (!/^[0-9]+(?:\.[0-9]{1,6})?$/.test(normalized)) {
    throw new Error('rate must be a positive decimal with at most 6 decimal places');
  }
  const wholePart = normalized.split('.')[0] ?? '';
  if (Number(wholePart) < 1) {
    throw new Error('rate must be at least 1');
  }
  if (!normalized.includes('.')) {
    return normalized;
  }
  return normalized.replace(/0+$/, '').replace(/\.$/, '');
}

function normalizeAdminPlan(value: unknown): MembershipsAdminPlanItem {
  // The generated v3 SDK unwraps a DataAction. Some composed backends still
  // project the same object under `data`; normalize this boundary, not the DTO.
  if (isRecord(value) && isRecord(value.data)) value = value.data;
  const item = isRecord(value) ? value as ApiRecord : {} as ApiRecord;
  const rawBenefits = readBenefitArray(item);
  const benefits = rawBenefits.map(normalizeAdminPlanBenefit);
  const rank = readNumber(item, 'rank', 0);
  const code = requireRecordString(item, 'code', 'Membership plan code is required');
  return {
    id: requireRecordString(item, 'id', 'Membership plan id is required'),
    category: readAdminCategory(item),
    audience: readAdminAudience(item),
    planNo: code,
    levelCode: code,
    name: requireRecordString(item, 'name', 'Membership plan name is required'),
    rank,
    status: readString(item, 'status') || 'active',
    // A backend without the opt-in column can't persist this policy.
    visibleOnStorefront: item.visibleOnStorefront === true,
    benefitCount: benefits.length,
    benefits,
    qualifications: readPlanQualificationArray(item),
    giftQuota: readNonNegativeNumber(item, 'giftQuota', 0),
    packageCount: readNumber(item, 'packageCount', 0),
    billingCycles: readBillingCycleArray(item),
    updatedAt: readString(item, 'updatedAt').trim(),
    autoProvisioned: isAutoProvisionedDescription(readString(item, 'description').trim() || undefined),
  };
}

/**
 * Reads the plan's purchase coverage.
 *
 * The backend already returns cycles in canonical order; sorting here keeps the
 * UI independent of that guarantee, and unknown cycles are kept (at the end) so
 * a future vocabulary extension is visible instead of silently dropped.
 */
function readBillingCycleArray(item: ApiRecord): string[] {
  const value = item['billingCycles'];
  if (!Array.isArray(value)) {
    return [];
  }
  const cycleOrder = ['once', 'day', 'week', 'month', 'quarter', 'year'];
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .sort((left, right) => {
      const leftIndex = cycleOrder.indexOf(left);
      const rightIndex = cycleOrder.indexOf(right);
      return (leftIndex < 0 ? cycleOrder.length : leftIndex)
        - (rightIndex < 0 ? cycleOrder.length : rightIndex);
    });
}

/**
 * Reads the plan's qualification grants.
 *
 * Older backends do not project the field; a missing array keeps the plan
 * editable and simply means "no qualification" instead of failing the list.
 */
function readPlanQualificationArray(item: ApiRecord): MembershipsAdminPlanQualificationInput[] {
  const value = item['qualifications'];
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is ApiRecord => isRecord(entry))
    .map((entry) => {
      const qualificationType = readString(entry, 'qualificationType').trim().toLowerCase();
      const status = readString(entry, 'status').trim().toLowerCase();
      return {
        code: readString(entry, 'code').trim(),
        name: readString(entry, 'name').trim(),
        qualificationType: (
          qualificationType === 'investor'
          || qualificationType === 'enterprise'
          || qualificationType === 'service'
            ? qualificationType
            : 'membership'
        ),
        ...(readString(entry, 'description').trim()
          ? { description: readString(entry, 'description').trim() }
          : {}),
        status: status === 'inactive' ? 'inactive' : 'active',
      } satisfies MembershipsAdminPlanQualificationInput;
    })
    .filter((qualification) => qualification.code.length > 0 && qualification.name.length > 0);
}

/** Detects the backend auto-provisioned placeholder marker. */
function isAutoProvisionedDescription(description: string | undefined): boolean {
  return Boolean(description && description.includes('Auto-provisioned'));
}

function readAdminCategory(item: ApiRecord): MembershipsAdminCategory {
  const raw = readString(item, 'category').trim().toLowerCase();
  if (raw === 'community') {
    return 'community';
  }
  if (raw === 'investment') {
    return 'investment';
  }
  return 'token';
}

/**
 * Reads the catalog audience.
 *
 * Older backends do not project the field; the fallback keeps rendering working
 * instead of failing the whole list, and `personal` is the historical default.
 */
function readAdminAudience(item: ApiRecord): MembershipsAdminAudience {
  const raw = readString(item, 'audience').trim().toLowerCase();
  if (raw === 'team') {
    return 'team';
  }
  if (raw === 'angel') {
    return 'angel';
  }
  if (raw === 'board') {
    return 'board';
  }
  return 'personal';
}

function readAudienceArray(item: ApiRecord, key: string): MembershipsAdminAudience[] {
  return readStringArray(item, key).filter(
    (value): value is MembershipsAdminAudience => (
      value === 'personal' || value === 'team' || value === 'angel' || value === 'board'
    ),
  );
}

function readCategoryArray(item: ApiRecord, key: string): MembershipsAdminCategory[] {
  return readStringArray(item, key).filter(
    (value): value is MembershipsAdminCategory => (
      value === 'token' || value === 'community' || value === 'investment'
    ),
  );
}

function readStringArray(item: ApiRecord, key: string): string[] {
  const value = item[key];
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((entry): entry is string => typeof entry === 'string');
}

function requiredMembershipText(value: string | undefined, fieldName: string): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new Error(`${fieldName} is required`);
  }
  return normalized;
}

function requiredMembershipCode(value: string | undefined, fieldName: string): string {
  const normalized = requiredMembershipText(value, fieldName);
  if (!/^[A-Za-z0-9_-]+$/.test(normalized)) {
    throw new Error(`${fieldName} may only contain letters, numbers, -, and _`);
  }
  return normalized;
}

function requiredPositiveInteger(value: number | undefined, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive integer`);
  }
  return value;
}

function requiredNonNegativeInteger(value: number | undefined, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative integer`);
  }
  return value;
}

function requiredListPage(value: number | undefined): number {
  return requiredPositiveInteger(value ?? 1, 'page');
}

function requiredListPageSize(value: number | undefined): number {
  const pageSize = requiredPositiveInteger(value ?? 20, 'pageSize');
  if (pageSize > 200) {
    throw new Error('pageSize must not exceed 200');
  }
  return pageSize;
}

function requiredPositiveInt64String(value: number | undefined, fieldName: string): string {
  return String(requiredPositiveInteger(value, fieldName));
}

function requiredNonNegativeInt64String(value: number | undefined, fieldName: string): string {
  return String(requiredNonNegativeInteger(value, fieldName));
}

function optionalNonNegativeInt64String(value: number | undefined, fieldName: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return requiredNonNegativeInt64String(value, fieldName);
}

function requiredMoneyAmount(value: string | undefined, fieldName: string): string {
  const normalized = requiredMembershipText(value, fieldName);
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    throw new Error(`${fieldName} must be a valid amount`);
  }
  return normalized;
}

function requiredDiscountRange(value: number | undefined, fieldName: string): number {
  const discount = requiredNonNegativeInteger(value, fieldName);
  if (discount < 1 || discount > 100) {
    throw new Error(`${fieldName} must be between 1 and 100`);
  }
  return discount;
}

function requiredResourceStatus(value: string | undefined, fieldName: string): 'active' | 'inactive' | 'disabled' {
  const status = (value ?? 'active').trim().toLowerCase();
  if (status === 'active' || status === 'inactive' || status === 'disabled') {
    return status;
  }
  throw new Error(`${fieldName} must be active, inactive, or disabled`);
}

function requiredMembershipMemberStatus(value: string | undefined): MembershipsAdminMemberStatus {
  const status = requiredMembershipText(value, 'status').toLowerCase();
  if (
    status === 'active'
    || status === 'inactive'
    || status === 'expired'
    || status === 'suspended'
    || status === 'cancelled'
  ) {
    return status;
  }
  throw new Error('status must be active, inactive, expired, suspended, or cancelled');
}

function requiredMembershipCategory(value: string | undefined, fieldName: string): MembershipsAdminCategory {
  const normalized = requiredMembershipText(value, fieldName).toLowerCase();
  if (normalized === 'token' || normalized === 'community' || normalized === 'investment') {
    return normalized;
  }
  throw new Error(`${fieldName} must be token, community, or investment`);
}

function requiredMembershipAudience(value: string | undefined, fieldName: string): MembershipsAdminAudience {
  const normalized = requiredMembershipText(value, fieldName).toLowerCase();
  if (normalized === 'personal' || normalized === 'team' || normalized === 'angel' || normalized === 'board') {
    return normalized;
  }
  throw new Error(`${fieldName} must be personal, team, angel, or board`);
}

function buildPlanMutationRequest(input: MembershipsAdminPlanMutationInput) {
  const rank = requiredNonNegativeInt64String(input.rank ?? 0, 'rank');
  return {
    category: requiredMembershipCategory(input.category, 'category'),
    audience: requiredMembershipAudience(input.audience, 'audience'),
    code: requiredMembershipCode(input.code, 'code'),
    name: requiredMembershipText(input.name, 'name'),
    rank,
    status: requiredResourceStatus(input.status, 'status'),
    ...(input.visibleOnStorefront === undefined ? {} : { visibleOnStorefront: input.visibleOnStorefront }),
    benefits: buildPlanBenefitMutationRequests(input.benefits ?? []),
    qualifications: buildPlanQualificationMutationRequests(input.qualifications ?? []),
    giftQuota: requiredNonNegativeInt64String(input.giftQuota ?? 0, 'giftQuota'),
  };
}

function buildPlanQualificationMutationRequests(
  inputs: MembershipsAdminPlanQualificationInput[],
): Array<{
  code: string;
  name: string;
  qualificationType: MembershipsAdminQualificationType;
  description?: string;
  status: 'active' | 'inactive';
}> {
  const codes = new Set<string>();
  return inputs.map((input) => {
    const code = requiredMembershipCode(input.code, 'qualification code');
    if (codes.has(code)) {
      throw new Error(`qualification code ${code} must be unique`);
    }
    codes.add(code);
    const qualificationType = requiredQualificationType(input.qualificationType);
    const status: 'active' | 'inactive' = input.status === 'inactive' ? 'inactive' : 'active';
    return {
      code,
      name: requiredMembershipText(input.name, 'qualification name'),
      qualificationType,
      description: optionalBoundedText(input.description),
      status,
    };
  });
}

function requiredQualificationType(
  value: string | undefined,
): MembershipsAdminQualificationType {
  const normalized = requiredMembershipText(value, 'qualificationType').toLowerCase();
  if (
    normalized === 'investor'
    || normalized === 'enterprise'
    || normalized === 'membership'
    || normalized === 'service'
  ) {
    return normalized;
  }
  throw new Error('qualificationType must be investor, enterprise, membership, or service');
}

function buildPlanBenefitMutationRequests(
  inputs: MembershipsAdminPlanBenefitInput[],
) {
  const allocatedIds = new Set<number>();
  for (const input of inputs) {
    if (input.id === undefined) {
      continue;
    }
    const id = requiredNonNegativeInteger(input.id, 'benefit id');
    if (allocatedIds.has(id)) {
      throw new Error(`benefit id ${id} must be unique`);
    }
    allocatedIds.add(id);
  }

  let nextId = 1;
  return inputs.map((input) => {
    while (allocatedIds.has(nextId)) {
      nextId++;
    }
    const id = input.id ?? nextId++;
    allocatedIds.add(id);
    return buildPlanBenefitMutationRequest(input, id);
  });
}

function buildPlanBenefitMutationRequest(
  input: MembershipsAdminPlanBenefitInput,
  id: number,
) {
  return {
    id: requiredNonNegativeInt64String(id, 'benefit id'),
    name: requiredMembershipText(input.name, 'benefit name'),
    benefitKey: optionalBoundedText(input.benefitKey),
    type: optionalBoundedText(input.type),
    description: optionalBoundedText(input.description),
    icon: readMediaResourceUrl(input.icon) || undefined,
    usageLimit: optionalNonNegativeInt64String(input.usageLimit, 'usageLimit'),
    usedCount: optionalNonNegativeInt64String(input.usedCount, 'usedCount'),
    claimed: input.claimed ?? false,
  };
}

function buildPackageGroupMutationRequest(input: MembershipsAdminPackageGroupMutationInput) {
  return {
    category: requiredMembershipCategory(input.category, 'category'),
    audience: requiredMembershipAudience(input.audience ?? 'personal', 'audience'),
    code: requiredMembershipCode(input.code, 'code'),
    name: requiredMembershipText(input.name, 'name'),
    description: optionalBoundedText(input.description),
    billingCycle: requiredMembershipText(input.billingCycle, 'billingCycle'),
    durationDays: requiredPositiveInt64String(input.durationDays, 'durationDays'),
    sortWeight: input.sortWeight === undefined ? '0' : requiredNonNegativeInt64String(input.sortWeight, 'sortWeight'),
    status: requiredResourceStatus(input.status, 'status'),
  };
}

function buildPackageMutationRequest(input: MembershipsAdminPackageMutationInput) {
  const billingCycle = input.billingCycle?.trim().toLowerCase();
  return {
    category: requiredMembershipCategory(input.category, 'category'),
    code: requiredMembershipCode(input.code, 'code'),
    packageGroupId: requiredMembershipText(input.packageGroupId, 'packageGroupId'),
    planId: requiredMembershipText(input.planId, 'planId'),
    ...(billingCycle ? { billingCycle: requiredBillingCycle(billingCycle) } : {}),
    name: requiredMembershipText(input.name, 'name'),
    priceAmount: requiredMoneyAmount(input.priceAmount, 'priceAmount'),
    currencyCode: normalizeCurrencyCode(input.currencyCode),
    durationDays: requiredPositiveInt64String(input.durationDays, 'durationDays'),
    discount: requiredDiscountRange(input.discount, 'discount'),
    status: requiredResourceStatus(input.status, 'status'),
  };
}

/** Billing cycle vocabulary shared with the backend catalog CHECK constraint. */
export type MembershipsAdminBillingCycle =
  | 'once'
  | 'day'
  | 'week'
  | 'month'
  | 'quarter'
  | 'year';

const MEMBERSHIP_BILLING_CYCLE_VALUES: readonly MembershipsAdminBillingCycle[] = [
  'once',
  'day',
  'week',
  'month',
  'quarter',
  'year',
];

function requiredBillingCycle(value: string): MembershipsAdminBillingCycle {
  const match = MEMBERSHIP_BILLING_CYCLE_VALUES.find((cycle) => cycle === value);
  if (!match) {
    throw new Error('billingCycle must be once, day, week, month, quarter, or year');
  }
  return match;
}

function buildRechargePackageMutationRequest(
  input: MembershipsAdminRechargePackageMutationInput,
): Parameters<BackendRechargesService['packages']['create']>[0] {
  return {
    priceAmount: requiredMoneyAmount(input.priceAmount, 'priceAmount'),
    currencyCode: normalizeCurrencyCode(input.currencyCode),
    bonusPoints: requiredNonNegativeInt64String(input.bonusPoints, 'bonusPoints'),
    discount: requiredDiscountRange(input.discount, 'discount'),
    status: input.status ?? 'active',
  };
}

function buildRechargeSettingsUpdateRequest(
  input: MembershipsAdminRechargeSettingsUpdateInput,
): RechargeSettingsUpdateInput {
  const normalized = normalizeRechargeSettings(input);
  return {
    baseCurrencyCode: normalized.baseCurrencyCode,
    basePointsPerCny: normalized.basePointsPerCny,
    currencyToCnyRates: normalized.currencyToCnyRates,
  };
}

function optionalBoundedText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

function readRecord(record: ApiRecord, key: string): ApiRecord {
  const value = record[key];
  return isRecord(value) ? value as ApiRecord : {};
}

function readNumber(record: ApiRecord, key: string, fallback: number): number {
  const raw = record[key];
  const parsed = typeof raw === 'number'
    ? raw
    : typeof raw === 'string'
      ? Number.parseInt(raw.trim(), 10)
      : Number.NaN;
  return Number.isInteger(parsed) ? parsed : fallback;
}

/** Reads a non-negative integer, clamping negative/invalid values to the fallback. */
function readNonNegativeNumber(record: ApiRecord, key: string, fallback: number): number {
  const parsed = readNumber(record, key, fallback);
  return parsed >= 0 ? parsed : fallback;
}

function requireRecordString(record: ApiRecord, key: string, message: string): string {
  const value = readString(record, key).trim();
  if (!value) {
    throw new Error(message);
  }
  return value;
}

function readBenefitArray(item: ApiRecord): unknown[] {
  if (Array.isArray(item['benefits'])) {
    return item['benefits'];
  }
  return [];
}

function normalizeAdminPlanBenefit(value: unknown): MembershipsAdminPlanBenefitInput {
  const item = isRecord(value) ? value as ApiRecord : {};
  return {
    id: optionalInteger(item, 'id'),
    name: readString(item, 'name').trim(),
    benefitKey: readString(item, 'benefitKey').trim() || undefined,
    type: readString(item, 'type').trim() || undefined,
    description: readString(item, 'description').trim() || undefined,
    icon: readMediaResource(item['icon']),
    usageLimit: optionalInteger(item, 'usageLimit'),
    usedCount: optionalInteger(item, 'usedCount'),
    claimed: typeof item['claimed'] === 'boolean' ? item['claimed'] : undefined,
  };
}

function optionalInteger(record: ApiRecord, key: string): number | undefined {
  const value = record[key];
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string'
      ? Number.parseInt(value.trim(), 10)
      : Number.NaN;
  if (Number.isInteger(parsed)) {
    return parsed;
  }
  return undefined;
}

function inferAdminBillingCycle(durationDays: number): string {
  if (durationDays >= 360) return 'year';
  if (durationDays >= 25 && durationDays <= 35) return 'month';
  if (durationDays === 7) return 'week';
  if (durationDays === 1) return 'day';
  return 'one_time';
}

function inferDurationFromBillingCycle(billingCycle: string): number {
  const normalized = billingCycle.trim().toLowerCase();
  if (normalized.includes('year')) return 365;
  if (normalized.includes('month')) return 30;
  if (normalized.includes('week')) return 7;
  if (normalized.includes('day')) return 1;
  return 30;
}
