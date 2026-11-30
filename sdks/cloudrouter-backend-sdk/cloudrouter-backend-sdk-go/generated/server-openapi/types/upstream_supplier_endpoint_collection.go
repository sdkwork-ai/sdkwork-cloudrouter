package types

// Upstream supplier endpoint collection schema exposed by Cloud Router.
type UpstreamSupplierEndpointCollection struct {
	Id string `json:"id"`
	Items []UpstreamSupplierEndpoint `json:"items"`
}
