package types

// Recharge package mutation request schema exposed by Cloud Router.
type RechargePackageMutationRequest struct {
	BonusPoints string `json:"bonusPoints"`
	CurrencyCode string `json:"currencyCode"`
	Discount int `json:"discount"`
	PriceAmount string `json:"priceAmount"`
	Status string `json:"status"`
}
