package types

// Upstream supplier list response schema exposed by Cloud Router.
type UpstreamSupplierListResponse struct {
	Items []UpstreamSupplier `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
