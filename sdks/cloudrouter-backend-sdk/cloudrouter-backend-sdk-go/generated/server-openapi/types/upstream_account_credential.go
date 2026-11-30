package types

// Upstream account credential schema exposed by Cloud Router.
type UpstreamAccountCredential struct {
	AuthMethodCode string `json:"authMethodCode"`
	CredentialName string `json:"credentialName"`
	CredentialVersion string `json:"credentialVersion"`
	ExpiresAt string `json:"expiresAt"`
	Id string `json:"id"`
	IsActive bool `json:"isActive"`
	LastRotatedAt string `json:"lastRotatedAt"`
	LastUsedAt string `json:"lastUsedAt"`
	LastVerifiedAt string `json:"lastVerifiedAt"`
	MaskedLabel string `json:"maskedLabel"`
	Priority int `json:"priority"`
	Status int `json:"status"`
}
