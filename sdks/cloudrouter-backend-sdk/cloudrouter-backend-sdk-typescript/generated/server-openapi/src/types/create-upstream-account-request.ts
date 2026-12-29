import type { CreateUpstreamAccountMembershipInput } from './create-upstream-account-membership-input';
import type { LlmProtocolConfig } from './llm-protocol-config';

/** Create upstream account request schema exposed by Cloud Router. */
export interface CreateUpstreamAccountRequest {
  /** Account code field on create upstream account request. */
  accountCode?: string | null;
  /** Account name field on create upstream account request. */
  accountName: string;
  /** Account type field on create upstream account request. */
  accountType?: string | null;
  /** Api key field on create upstream account request. */
  apiKey?: string | null;
  /** Auth method code field on create upstream account request. */
  authMethodCode: string;
  /** Whether invocations routed to this upstream account participate in billing and may deduct Token Bank balance. Defaults to true; false serves traffic without holds, Token Bank debits, or customer charges and records zero-charge usage facts. */
  billingEnabled?: boolean | null;
  /** Funding mode of this upstream account: prepay holds an estimated charge before dispatch, postpay settles after completion. Independent of billingEnabled, which decides whether the account participates in billing at all. */
  billingMode?: string | null;
  /** Contract cost multiplier field on create upstream account request. */
  contractCostMultiplier?: string | null;
  /** Default base url field on create upstream account request. */
  defaultBaseUrl?: string | null;
  /** Environment field on create upstream account request. */
  environment?: number | null;
  /** External account id field on create upstream account request. */
  externalAccountId?: string | null;
  /** Initial account-group memberships created atomically in the same transaction as the account. Each entry joins the account to one group with its own per-membership supported-model declaration; omitted or empty means the account is created without group memberships. */
  memberships?: CreateUpstreamAccountMembershipInput[] | null;
  /** Mock enabled field on create upstream account request. */
  mockEnabled?: boolean | null;
  /** Organization that owns the upstream account. Optional on the wire; when supplied it must equal the authenticated organization scope, which is always persisted as the account organization_id. */
  organizationId?: string | null;
  /** Preferred endpoint id field on create upstream account request. */
  preferredEndpointId?: string | null;
  /** Protocols field on create upstream account request. */
  protocols?: LlmProtocolConfig[] | null;
  /** Quota limit field on create upstream account request. */
  quotaLimit?: string | null;
  /** Region code field on create upstream account request. */
  regionCode?: string | null;
  /** Rpm limit field on create upstream account request. */
  rpmLimit?: string | null;
  /** Status field on create upstream account request. */
  status?: number | null;
  /** Supplier id field on create upstream account request. */
  supplierId: string;
  /** Timeout ms field on create upstream account request. */
  timeoutMs?: number | null;
  /** Upstream balance currency field on create upstream account request. */
  upstreamBalanceCurrency?: string | null;
}
