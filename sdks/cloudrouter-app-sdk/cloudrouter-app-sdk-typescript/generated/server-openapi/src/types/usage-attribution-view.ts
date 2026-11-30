/** Immutable request-time attribution. Nullable references remain unknown rather than being inferred for legacy rows. */
export interface UsageAttributionView {
  tenantId?: string;
  userId?: string;
  authorizationOrganizationId?: string;
  billingOrganizationId?: string;
  applicationId?: string;
  enterpriseOrderId?: string;
  enterpriseOrderNo?: string;
  seatId?: string;
  seatNameSnapshot?: string;
  seatAssignedAtEpochMillis?: string;
  seatAllocationMethod?: string;
  seatPolicyId?: string;
  userNameSnapshot?: string;
  authorizationOrganizationNameSnapshot?: string;
  billingOrganizationNameSnapshot?: string;
  status: 'resolved' | 'unresolved' | 'not_applicable' | 'legacy_unresolved';
  seatStatus: 'resolved' | 'unresolved' | 'not_applicable' | 'legacy_unresolved';
  reasonCode?: string;
  resolvedAtEpochMillis?: string;
  commerceOrderId?: string;
  commerceSubscriptionId?: string;
  commercePaymentId?: string;
  billingWalletId?: string;
  snapshot?: Record<string, unknown>;
}
