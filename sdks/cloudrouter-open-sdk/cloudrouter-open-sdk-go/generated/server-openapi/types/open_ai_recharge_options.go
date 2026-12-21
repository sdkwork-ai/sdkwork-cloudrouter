package types

// OpenAI-compatible open ai recharge options schema exposed by Cloud Router.
type OpenAiRechargeOptions struct {
	Agreement string `json:"agreement"`
	CurrencyCode string `json:"currencyCode"`
	CustomAmountSupported bool `json:"customAmountSupported"`
	Items []OpenAiRechargeOption `json:"items"`
	MaxAmount string `json:"maxAmount"`
	MinAmount string `json:"minAmount"`
	PointsUnit string `json:"pointsUnit"`
}
