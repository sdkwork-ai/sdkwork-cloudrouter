package types

// Admin recharge settings schema exposed by Cloud Router.
type AdminRechargeSettings struct {
	BaseCurrencyCode string `json:"baseCurrencyCode"`
	BasePointsPerCny string `json:"basePointsPerCny"`
	CurrencyToCnyRates map[string]string `json:"currencyToCnyRates"`
}
