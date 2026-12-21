package types

// OpenAI-compatible open ai recharge option schema exposed by Cloud Router.
type OpenAiRechargeOption struct {
	BonusPoints int `json:"bonusPoints"`
	CurrencyCode string `json:"currencyCode"`
	GrantAmount int `json:"grantAmount"`
	Label string `json:"label"`
	PackageId string `json:"packageId"`
	Points int `json:"points"`
	PriceAmount string `json:"priceAmount"`
	Recommended bool `json:"recommended"`
}
