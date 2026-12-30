import type { LlmProtocolConfig } from './llm-protocol-config';
import type { UpstreamAccountMembership } from './upstream-account-membership';

/** Upstream account schema exposed by Cloud Router. */
export interface UpstreamAccount {
  /** Account code field on upstream account. */
  accountCode: string;
  /** Account name field on upstream account. */
  accountName: string;
  /** Account type field on upstream account. */
  accountType: string;
  /** Auth method code field on upstream account. */
  authMethodCode: string;
  /** Billing enabled field on upstream account. */
  billingEnabled: boolean;
  /** Billing mode field on upstream account. */
  billingMode: string;
  /** Contract cost multiplier field on upstream account. */
  contractCostMultiplier: string;
  /** Default base url field on upstream account. */
  defaultBaseUrl: string | null;
  /** Environment field on upstream account. */
  environment: number | null;
  /** External account id field on upstream account. */
  externalAccountId: string | null;
  /** Account group ids the account currently belongs to (many-to-many); sorted by group id. */
  groupIds: string[];
  /** Whether the account currently owns an active, unexpired credential with a non-empty secret; batched into the account read model. */
  hasActiveCredential?: boolean;
  /** Health status field on upstream account. */
  healthStatus: number;
  /** Id field on upstream account. */
  id: string;
  /** Most recent account connection test timestamp (RFC 3339 UTC), null when never tested. */
  lastTestedAt?: string | null;
  /** Active account-group memberships with per-membership routing settings and supported-model overrides, sorted by account group id and bounded to the account's group limit. Read models return them with the account list/detail so clients assemble account rows without one members request per group. */
  memberships: UpstreamAccountMembership[];
  /** Mock enabled field on upstream account. */
  mockEnabled: boolean;
  /** Organization id field on upstream account. */
  organizationId: string;
  /** Preferred endpoint id field on upstream account. */
  preferredEndpointId: string | null;
  /** Protocols field on upstream account. */
  protocols: LlmProtocolConfig[];
  /** Quota limit field on upstream account. */
  quotaLimit: string | null;
  /** Quota used field on upstream account. */
  quotaUsed: string | null;
  /** Region code field on upstream account. */
  regionCode: string | null;
  /** Rpm limit field on upstream account. */
  rpmLimit: string | null;
  /** Status field on upstream account. */
  status: number;
  /** Supplier code field on upstream account. */
  supplierCode: string;
  /** Supplier id field on upstream account. */
  supplierId: string;
  /** Whether the most recent account connection test passed (health_status = 1). */
  testPassed?: boolean;
  /** Timeout ms field on upstream account. */
  timeoutMs: number | null;
  /** Updated at field on upstream account. */
  updatedAt: string;
  /** Upstream balance amount field on upstream account. */
  upstreamBalanceAmount: string | null;
  /** Upstream balance currency field on upstream account. */
  upstreamBalanceCurrency: string | null;
  /** Uuid field on upstream account. */
  uuid: string;
  /** Version field on upstream account. */
  version: string;
}
