package types

// Upstream account credential list response schema exposed by Cloud Router.
type UpstreamAccountCredentialListResponse struct {
	Items []UpstreamAccountCredential `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
