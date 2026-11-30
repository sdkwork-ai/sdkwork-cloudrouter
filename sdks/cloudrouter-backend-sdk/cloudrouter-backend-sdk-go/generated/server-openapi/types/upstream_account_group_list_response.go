package types

// Upstream account group list response schema exposed by Cloud Router.
type UpstreamAccountGroupListResponse struct {
	Items []UpstreamAccountGroup `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
