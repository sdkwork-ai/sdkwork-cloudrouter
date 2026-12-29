import type { JsonValue } from './json-value';

/** Immutable request-time usage attribution for one request log row. Nullable references stay unknown for legacy rows instead of being inferred. */
export interface UsageAttributionView {
  /** IAM application the request was attributed to. */
  applicationId?: string | null;
  /** Organization that authorized the request. */
  authorizationOrganizationId?: string | null;
  /** Authorization organization name captured when the request completed. */
  authorizationOrganizationNameSnapshot?: string | null;
  /** Organization charged for the request. */
  billingOrganizationId?: string | null;
  /** Billing organization name captured when the request completed. */
  billingOrganizationNameSnapshot?: string | null;
  /** Verified billing wallet reference. */
  billingWalletId?: string | null;
  /** Verified commerce order reference. */
  commerceOrderId?: string | null;
  /** Verified commerce payment reference. */
  commercePaymentId?: string | null;
  /** Verified commerce subscription reference. */
  commerceSubscriptionId?: string | null;
  /** IAM enterprise authorization order the request was attributed to. */
  enterpriseOrderId?: string | null;
  /** Human-readable enterprise authorization order number snapshot. */
  enterpriseOrderNo?: string | null;
  /** Membership seat assignment the request was attributed to. */
  membershipSeatAssignmentId?: string | null;
  /** Seat number within the membership team subscription. */
  membershipSeatNo?: string | null;
  /** Membership team subscription whose seat admitted the request. */
  membershipSubscriptionId?: string | null;
  /** Membership subscription lifecycle status captured at admission. */
  membershipSubscriptionStatus?: string | null;
  /** Verified IAM organization member id captured for organization-login traffic. */
  organizationMemberId?: string | null;
  /** Why attribution resolved the way it did. */
  reasonCode?: string | null;
  /** Epoch milliseconds when attribution resolved. */
  resolvedAtEpochMillis?: string | null;
  /** How the seat was allocated: manual, department_auto, or department_login. */
  seatAllocationMethod?: string | null;
  /** Epoch milliseconds when the seat was assigned. */
  seatAssignedAtEpochMillis?: string | null;
  /** IAM enterprise seat the request was attributed to; null when seat attribution is not resolved. */
  seatId?: string | null;
  /** Seat name captured when the request completed. */
  seatNameSnapshot?: string | null;
  /** Seat allocation policy that produced the attribution. */
  seatPolicyId?: string | null;
  /** Seat attribution resolution status. */
  seatStatus: 'resolved' | 'unresolved' | 'not_applicable' | 'legacy_unresolved';
  /** Bounded JSON attribution snapshot captured at request completion. */
  snapshot?: Record<string, JsonValue> | null;
  /** Usage attribution resolution status. */
  status: 'resolved' | 'unresolved' | 'not_applicable' | 'legacy_unresolved';
  /** Cloud Router tenant that recorded the usage. */
  tenantId?: string | null;
  /** Cloud Router user that issued the request. */
  userId?: string | null;
  /** User display name captured when the request completed. */
  userNameSnapshot?: string | null;
}
