package types

// Admin recharge record schema exposed by Cloud Router.
type AdminRechargeRecord struct {
	Amount string `json:"amount"`
	Id string `json:"id"`
	Method string `json:"method"`
	Status string `json:"status"`
	Time string `json:"time"`
	TradeNo string `json:"tradeNo"`
	UsdCredited string `json:"usdCredited"`
	User string `json:"user"`
	UserId string `json:"userId"`
}
