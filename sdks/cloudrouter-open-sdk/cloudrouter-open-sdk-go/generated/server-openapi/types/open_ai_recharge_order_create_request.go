package types

// OpenAI-compatible open ai recharge order create request schema exposed by Cloud Router.
type OpenAiRechargeOrderCreateRequest struct {
	Amount string `json:"amount"`
	IdempotencyKey string `json:"idempotencyKey"`
	PackageId string `json:"packageId"`
	PaymentMethod string `json:"paymentMethod"`
}
