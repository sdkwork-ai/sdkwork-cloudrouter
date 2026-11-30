package types

// Immutable request-time attribution. Nullable references remain unknown rather than being inferred for legacy rows.
type UsageAttributionView struct {
	TenantId string `json:"tenantId"`
	UserId string `json:"userId"`
	AuthorizationOrganizationId string `json:"authorizationOrganizationId"`
	BillingOrganizationId string `json:"billingOrganizationId"`
	ApplicationId string `json:"applicationId"`
	EnterpriseOrderId string `json:"enterpriseOrderId"`
	EnterpriseOrderNo string `json:"enterpriseOrderNo"`
	SeatId string `json:"seatId"`
	SeatNameSnapshot string `json:"seatNameSnapshot"`
	SeatAssignedAtEpochMillis string `json:"seatAssignedAtEpochMillis"`
	SeatAllocationMethod string `json:"seatAllocationMethod"`
	SeatPolicyId string `json:"seatPolicyId"`
	UserNameSnapshot string `json:"userNameSnapshot"`
	AuthorizationOrganizationNameSnapshot string `json:"authorizationOrganizationNameSnapshot"`
	BillingOrganizationNameSnapshot string `json:"billingOrganizationNameSnapshot"`
	Status string `json:"status"`
	SeatStatus string `json:"seatStatus"`
	ReasonCode string `json:"reasonCode"`
	ResolvedAtEpochMillis string `json:"resolvedAtEpochMillis"`
	CommerceOrderId string `json:"commerceOrderId"`
	CommerceSubscriptionId string `json:"commerceSubscriptionId"`
	CommercePaymentId string `json:"commercePaymentId"`
	BillingWalletId string `json:"billingWalletId"`
	Snapshot map[string]interface{} `json:"snapshot"`
}
