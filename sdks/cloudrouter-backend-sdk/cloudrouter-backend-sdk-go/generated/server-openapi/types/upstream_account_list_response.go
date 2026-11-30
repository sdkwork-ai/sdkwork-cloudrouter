package types

// Upstream account list response schema exposed by Cloud Router.
type UpstreamAccountListResponse struct {
	Items []UpstreamAccount `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
