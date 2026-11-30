package types

// Upstream account verification schema exposed by Cloud Router.
type UpstreamAccountVerification struct {
	AccountId string `json:"accountId"`
	CredentialId string `json:"credentialId"`
	EndpointId string `json:"endpointId"`
	Id string `json:"id"`
	LatencyMs string `json:"latencyMs"`
	Message string `json:"message"`
	StatusCode int `json:"statusCode"`
	Success bool `json:"success"`
	SupplierCode string `json:"supplierCode"`
	VerifiedAt string `json:"verifiedAt"`
}
