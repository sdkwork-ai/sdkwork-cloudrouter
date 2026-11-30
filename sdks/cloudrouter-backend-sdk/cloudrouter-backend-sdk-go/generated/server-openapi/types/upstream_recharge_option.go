package types

// Upstream recharge option schema exposed by Cloud Router.
type UpstreamRechargeOption struct {
	BonusPoints int `json:"bonusPoints"`
	CurrencyCode string `json:"currencyCode"`
	GrantAmount int `json:"grantAmount"`
	Label string `json:"label"`
	PackageId string `json:"packageId"`
	Points int `json:"points"`
	PriceAmount string `json:"priceAmount"`
	Recommended bool `json:"recommended"`
}
