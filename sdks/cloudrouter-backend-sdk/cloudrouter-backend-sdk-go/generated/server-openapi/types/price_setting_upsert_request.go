package types

// Price setting upsert request schema exposed by Cloud Router.
type PriceSettingUpsertRequest struct {
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	FormulaMode string `json:"formulaMode"`
	MarkupAmount string `json:"markupAmount"`
	Multiplier string `json:"multiplier"`
	OfficialRateCode string `json:"officialRateCode"`
	PricingPlanId string `json:"pricingPlanId"`
	Priority string `json:"priority"`
	RuleId string `json:"ruleId"`
	Schedule map[string]interface{} `json:"schedule"`
	Status string `json:"status"`
	UnitPriceOverride string `json:"unitPriceOverride"`
}
