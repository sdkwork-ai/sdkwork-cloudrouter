package types

// Upstream supplier recharge order response schema exposed by Cloud Router.
type UpstreamSupplierRechargeOrderResponse struct {
	Item UpstreamRechargeOrder `json:"item"`
}
