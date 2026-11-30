package types

// Upstream account resource collection schema exposed by Cloud Router.
type UpstreamAccountResourceCollection struct {
	Id string `json:"id"`
	Items []UpstreamResourceEntitlement `json:"items"`
}
