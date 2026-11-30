package types

// Upstream supplier auth method list response schema exposed by Cloud Router.
type UpstreamSupplierAuthMethodListResponse struct {
	Items []UpstreamSupplierAuthMethod `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
