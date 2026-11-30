package types

// Upstream supplier endpoint list response schema exposed by Cloud Router.
type UpstreamSupplierEndpointListResponse struct {
	Items []UpstreamSupplierEndpoint `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
