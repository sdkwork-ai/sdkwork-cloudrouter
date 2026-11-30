package types

// Upstream account resource list response schema exposed by Cloud Router.
type UpstreamAccountResourceListResponse struct {
	Items []UpstreamResourceEntitlement `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
