package types

// Create upstream account credential request schema exposed by Cloud Router.
type CreateUpstreamAccountCredentialRequest struct {
	CredentialName string `json:"credentialName"`
	ExpiresAt string `json:"expiresAt"`
	Priority int `json:"priority"`
	Secret string `json:"secret"`
}
