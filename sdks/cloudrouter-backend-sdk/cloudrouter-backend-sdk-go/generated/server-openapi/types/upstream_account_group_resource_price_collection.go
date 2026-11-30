package types

// Upstream account group resource price collection schema exposed by Cloud Router.
type UpstreamAccountGroupResourcePriceCollection struct {
	Id string `json:"id"`
	Items []UpstreamAccountGroupResourcePrice `json:"items"`
}
