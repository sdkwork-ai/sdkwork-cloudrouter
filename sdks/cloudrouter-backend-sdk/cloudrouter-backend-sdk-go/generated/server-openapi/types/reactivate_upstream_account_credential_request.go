package types

// Reactivate upstream account credential request schema exposed by Cloud Router.
type ReactivateUpstreamAccountCredentialRequest struct {
	CredentialName string `json:"credentialName"`
	Priority int `json:"priority"`
}
