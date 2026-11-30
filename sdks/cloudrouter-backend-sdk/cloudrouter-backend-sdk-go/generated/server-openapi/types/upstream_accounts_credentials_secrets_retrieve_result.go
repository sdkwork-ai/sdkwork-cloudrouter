package types

// Upstream accounts credentials secrets retrieve result schema exposed by Cloud Router.
type UpstreamAccountsCredentialsSecretsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
