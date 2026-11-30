package types

// Upstream supplier resource collection schema exposed by Cloud Router.
type UpstreamSupplierResourceCollection struct {
	Id string `json:"id"`
	Items []UpstreamResourceEntitlement `json:"items"`
}
