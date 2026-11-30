package types

// Upstream supplier resource list response schema exposed by Cloud Router.
type UpstreamSupplierResourceListResponse struct {
	Items []UpstreamResourceEntitlement `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
