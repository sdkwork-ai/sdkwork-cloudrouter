package types

// Verify upstream account request schema exposed by Cloud Router.
type VerifyUpstreamAccountRequest struct {
	CredentialId string `json:"credentialId"`
	EndpointId string `json:"endpointId"`
	TimeoutMs int `json:"timeoutMs"`
}
