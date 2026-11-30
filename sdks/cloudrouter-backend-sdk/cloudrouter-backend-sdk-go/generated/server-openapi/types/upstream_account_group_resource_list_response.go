package types

// Upstream account group resource list response schema exposed by Cloud Router.
type UpstreamAccountGroupResourceListResponse struct {
	Items []UpstreamResourceEntitlement `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
