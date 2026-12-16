package types

// Upstream account group tag list response schema exposed by Cloud Router.
type UpstreamAccountGroupTagListResponse struct {
	Items []UpstreamAccountGroupTag `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
