package types

// Admin pricing rule schema exposed by Cloud Router.
type AdminPricingRule struct {
	CatalogKey string `json:"catalogKey"`
	Conditions []map[string]interface{} `json:"conditions"`
	CreatedAt string `json:"createdAt"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	FormulaMode string `json:"formulaMode"`
	Id string `json:"id"`
	MarkupAmount string `json:"markupAmount"`
	MeterCode string `json:"meterCode"`
	Multiplier string `json:"multiplier"`
	OperationCode string `json:"operationCode"`
	PlanCode string `json:"planCode"`
	PricingPlanId string `json:"pricingPlanId"`
	Priority int `json:"priority"`
	ProductCode string `json:"productCode"`
	ProviderCode string `json:"providerCode"`
	RegionCode string `json:"regionCode"`
	RuleCode string `json:"ruleCode"`
	Schedule map[string]interface{} `json:"schedule"`
	Status string `json:"status"`
	UnitPriceOverride string `json:"unitPriceOverride"`
	UpdatedAt string `json:"updatedAt"`
}
