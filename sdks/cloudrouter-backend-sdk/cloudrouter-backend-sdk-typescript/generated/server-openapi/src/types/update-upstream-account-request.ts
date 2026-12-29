import type { CreateUpstreamAccountMembershipInput } from './create-upstream-account-membership-input';
import type { LlmProtocolConfig } from './llm-protocol-config';

/** Update upstream account request schema exposed by Cloud Router. */
export interface UpdateUpstreamAccountRequest {
  /** Account name field on update upstream account request. */
  accountName?: string;
  /** Account type field on update upstream account request. */
  accountType?: string | null;
  /** Auth method code field on update upstream account request. */
  authMethodCode?: string;
  /** Whether invocations routed to this upstream account participate in billing and may deduct Token Bank balance. Omitted keeps the current value; false serves traffic without holds, Token Bank debits, or customer charges and records zero-charge usage facts. */
  billingEnabled?: boolean | null;
  /** Funding mode of this upstream account: prepay or postpay. Omitted keeps the current value; independent of billingEnabled. */
  billingMode?: string | null;
  /** Contract cost multiplier field on update upstream account request. */
  contractCostMultiplier?: string | null;
  /** Default base url field on update upstream account request. */
  defaultBaseUrl?: string | null;
  /** Environment field on update upstream account request. */
  environment?: number | null;
  /** External account id field on update upstream account request. */
  externalAccountId?: string | null;
  /** Account-group memberships replaced atomically in the same transaction as the account update. Omitted keeps the current memberships; an array (including an empty array) replaces the complete membership set, with each item carrying its own per-membership configuration. */
  memberships?: CreateUpstreamAccountMembershipInput[] | null;
  /** Mock enabled field on update upstream account request. */
  mockEnabled?: boolean | null;
  /** Organization that owns the upstream account. Immutable; when supplied it must equal the account's existing organization scope. */
  organizationId?: string | null;
  /** Preferred endpoint id field on update upstream account request. */
  preferredEndpointId?: string | null;
  /** Protocols field on update upstream account request. */
  protocols?: LlmProtocolConfig[] | null;
  /** Quota limit field on update upstream account request. */
  quotaLimit?: string | null;
  /** Region code field on update upstream account request. */
  regionCode?: string | null;
  /** Rpm limit field on update upstream account request. */
  rpmLimit?: string | null;
  /** Status field on update upstream account request. */
  status?: number | null;
  /** Supplier id field on update upstream account request. */
  supplierId?: string;
  /** Timeout ms field on update upstream account request. */
  timeoutMs?: number | null;
  /** Upstream balance currency field on update upstream account request. */
  upstreamBalanceCurrency?: string | null;
}
