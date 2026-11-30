package types

// Upstream account credential secret schema exposed by Cloud Router.
type UpstreamAccountCredentialSecret struct {
	AccountId string `json:"accountId"`
	AuthMethodCode string `json:"authMethodCode"`
	CredentialName string `json:"credentialName"`
	CredentialVersion string `json:"credentialVersion"`
	Id string `json:"id"`
	IsActive bool `json:"isActive"`
	MaskedLabel string `json:"maskedLabel"`
	Secret string `json:"secret"`
	Status int `json:"status"`
}
