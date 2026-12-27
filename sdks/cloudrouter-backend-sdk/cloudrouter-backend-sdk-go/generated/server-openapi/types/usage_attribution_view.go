package types

// Immutable request-time usage attribution for one request log row. Nullable references stay unknown for legacy rows instead of being inferred.
type UsageAttributionView struct {
	ApplicationId string `json:"applicationId"`
	AuthorizationOrganizationId string `json:"authorizationOrganizationId"`
	AuthorizationOrganizationNameSnapshot string `json:"authorizationOrganizationNameSnapshot"`
	BillingOrganizationId string `json:"billingOrganizationId"`
	BillingOrganizationNameSnapshot string `json:"billingOrganizationNameSnapshot"`
	BillingWalletId string `json:"billingWalletId"`
	CommerceOrderId string `json:"commerceOrderId"`
	CommercePaymentId string `json:"commercePaymentId"`
	CommerceSubscriptionId string `json:"commerceSubscriptionId"`
	EnterpriseOrderId string `json:"enterpriseOrderId"`
	EnterpriseOrderNo string `json:"enterpriseOrderNo"`
	MembershipSeatAssignmentId string `json:"membershipSeatAssignmentId"`
	MembershipSeatNo string `json:"membershipSeatNo"`
	MembershipSubscriptionId string `json:"membershipSubscriptionId"`
	MembershipSubscriptionStatus string `json:"membershipSubscriptionStatus"`
	ReasonCode string `json:"reasonCode"`
	ResolvedAtEpochMillis string `json:"resolvedAtEpochMillis"`
	SeatAllocationMethod string `json:"seatAllocationMethod"`
	SeatAssignedAtEpochMillis string `json:"seatAssignedAtEpochMillis"`
	SeatId string `json:"seatId"`
	SeatNameSnapshot string `json:"seatNameSnapshot"`
	SeatPolicyId string `json:"seatPolicyId"`
	SeatStatus string `json:"seatStatus"`
	Snapshot map[string]JsonValue `json:"snapshot"`
	Status string `json:"status"`
	TenantId string `json:"tenantId"`
	UserId string `json:"userId"`
	UserNameSnapshot string `json:"userNameSnapshot"`
}
