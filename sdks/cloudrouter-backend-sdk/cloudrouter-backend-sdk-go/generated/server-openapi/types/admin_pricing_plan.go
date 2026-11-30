package types

// Admin pricing plan schema exposed by Cloud Router.
type AdminPricingPlan struct {
	BasePriceSide string `json:"basePriceSide"`
	ChargeMode string `json:"chargeMode"`
	CreatedAt string `json:"createdAt"`
	CurrencyCode string `json:"currencyCode"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	FallbackPolicy string `json:"fallbackPolicy"`
	Id string `json:"id"`
	MinimumChargeAmount string `json:"minimumChargeAmount"`
	PlanCode string `json:"planCode"`
	PlanName string `json:"planName"`
	RoundingMode string `json:"roundingMode"`
	SettlementMode string `json:"settlementMode"`
	Status string `json:"status"`
	UpdatedAt string `json:"updatedAt"`
	Version string `json:"version"`
}
