package types

// Live balance of the relay account that owns the recharge API key.
type UpstreamRechargeBalance struct {
	Amount string `json:"amount"`
	CheckedAt string `json:"checkedAt"`
	CurrencyCode string `json:"currencyCode"`
	Frozen string `json:"frozen"`
	Unit string `json:"unit"`
}
