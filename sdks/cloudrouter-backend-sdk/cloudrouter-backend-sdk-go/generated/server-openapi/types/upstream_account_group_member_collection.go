package types

// Upstream account group member collection schema exposed by Cloud Router.
type UpstreamAccountGroupMemberCollection struct {
	Id string `json:"id"`
	Items []UpstreamAccountGroupMember `json:"items"`
}
