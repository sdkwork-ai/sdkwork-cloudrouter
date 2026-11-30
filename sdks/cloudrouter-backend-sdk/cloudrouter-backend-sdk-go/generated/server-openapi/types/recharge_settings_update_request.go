package types

// Recharge settings update request schema exposed by Cloud Router.
type RechargeSettingsUpdateRequest struct {
	BaseCurrencyCode string `json:"baseCurrencyCode"`
	BasePointsPerCny string `json:"basePointsPerCny"`
	CurrencyToCnyRates map[string]string `json:"currencyToCnyRates"`
}
