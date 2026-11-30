package types

// Replace upstream account group members request schema exposed by Cloud Router.
type ReplaceUpstreamAccountGroupMembersRequest struct {
	Items []UpstreamAccountGroupMemberInput `json:"items"`
}
