package types

// Pricing plan update request schema exposed by Cloud Router.
type PricingPlanUpdateRequest struct {
	BasePriceSide string `json:"basePriceSide"`
	ChargeMode string `json:"chargeMode"`
	CurrencyCode string `json:"currencyCode"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	MinimumChargeAmount string `json:"minimumChargeAmount"`
	PlanCode string `json:"planCode"`
	PlanName string `json:"planName"`
	RoundingMode string `json:"roundingMode"`
	SettlementMode string `json:"settlementMode"`
	Status string `json:"status"`
}
