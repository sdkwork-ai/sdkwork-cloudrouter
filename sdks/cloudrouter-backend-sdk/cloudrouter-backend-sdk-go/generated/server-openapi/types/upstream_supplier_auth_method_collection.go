package types

// Upstream supplier auth method collection schema exposed by Cloud Router.
type UpstreamSupplierAuthMethodCollection struct {
	Id string `json:"id"`
	Items []UpstreamSupplierAuthMethod `json:"items"`
}
