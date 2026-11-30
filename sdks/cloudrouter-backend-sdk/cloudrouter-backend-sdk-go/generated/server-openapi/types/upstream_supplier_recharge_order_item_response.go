package types

// Upstream supplier recharge order item response schema exposed by Cloud Router.
type UpstreamSupplierRechargeOrderItemResponse struct {
	Item UpstreamRechargeOrder `json:"item"`
}
