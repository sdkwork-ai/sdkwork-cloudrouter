package types

// Upstream supplier initialization schema exposed by Cloud Router.
type UpstreamSupplierInitialization struct {
	Created int `json:"created"`
	Skipped int `json:"skipped"`
	Total int `json:"total"`
	Updated int `json:"updated"`
}
