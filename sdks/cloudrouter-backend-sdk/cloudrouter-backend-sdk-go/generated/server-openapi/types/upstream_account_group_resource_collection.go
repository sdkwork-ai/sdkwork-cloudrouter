package types

// Upstream account group resource collection schema exposed by Cloud Router.
type UpstreamAccountGroupResourceCollection struct {
	Id string `json:"id"`
	Items []UpstreamResourceEntitlement `json:"items"`
}
