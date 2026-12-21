package types

// OpenAI-compatible open ai recharge balance schema exposed by Cloud Router.
type OpenAiRechargeBalance struct {
	Amount string `json:"amount"`
	CheckedAt string `json:"checkedAt"`
	CurrencyCode string `json:"currencyCode"`
	Frozen string `json:"frozen"`
	Unit string `json:"unit"`
}
