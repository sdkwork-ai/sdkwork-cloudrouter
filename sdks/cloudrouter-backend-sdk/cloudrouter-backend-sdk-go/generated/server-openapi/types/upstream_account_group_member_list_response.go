package types

// Upstream account group member list response schema exposed by Cloud Router.
type UpstreamAccountGroupMemberListResponse struct {
	Items []UpstreamAccountGroupMember `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
