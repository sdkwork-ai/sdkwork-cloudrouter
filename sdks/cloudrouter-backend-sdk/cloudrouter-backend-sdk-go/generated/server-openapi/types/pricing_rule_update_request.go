package types

// Pricing rule update request schema exposed by Cloud Router.
type PricingRuleUpdateRequest struct {
	CatalogKey string `json:"catalogKey"`
	Conditions []map[string]interface{} `json:"conditions"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	FormulaMode string `json:"formulaMode"`
	MarkupAmount string `json:"markupAmount"`
	MeterCode string `json:"meterCode"`
	Multiplier string `json:"multiplier"`
	OperationCode string `json:"operationCode"`
	PricingPlanId string `json:"pricingPlanId"`
	Priority int `json:"priority"`
	ProductCode string `json:"productCode"`
	ProviderCode string `json:"providerCode"`
	RegionCode string `json:"regionCode"`
	RuleCode string `json:"ruleCode"`
	Schedule map[string]interface{} `json:"schedule"`
	Status string `json:"status"`
	UnitPriceOverride string `json:"unitPriceOverride"`
}
