package types

// Create upstream supplier recharge order request schema exposed by Cloud Router.
type CreateUpstreamSupplierRechargeOrderRequest struct {
	Amount string `json:"amount"`
	PackageId string `json:"packageId"`
	PaymentMethod string `json:"paymentMethod"`
}
