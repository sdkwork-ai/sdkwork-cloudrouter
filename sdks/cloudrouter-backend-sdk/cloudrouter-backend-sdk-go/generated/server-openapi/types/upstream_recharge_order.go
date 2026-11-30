package types

// Upstream recharge order schema exposed by Cloud Router.
type UpstreamRechargeOrder struct {
	Amount string `json:"amount"`
	CashierUrl string `json:"cashierUrl"`
	CreatedAt string `json:"createdAt"`
	CurrencyCode string `json:"currencyCode"`
	ExpiresAt string `json:"expiresAt"`
	Id string `json:"id"`
	NextAction string `json:"nextAction"`
	OrderId string `json:"orderId"`
	OrderNo string `json:"orderNo"`
	OutTradeNo string `json:"outTradeNo"`
	PaidAt string `json:"paidAt"`
	Points int `json:"points"`
	QrCodePayload string `json:"qrCodePayload"`
	Status string `json:"status"`
}
