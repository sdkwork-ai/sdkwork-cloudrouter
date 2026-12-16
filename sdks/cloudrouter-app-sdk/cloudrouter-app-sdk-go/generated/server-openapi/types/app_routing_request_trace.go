package types

// App routing request trace schema exposed by Cloud Router.
type AppRoutingRequestTrace struct {
	Duration string `json:"duration"`
	EndedAt string `json:"endedAt"`
	ErrorMessageMasked string `json:"errorMessageMasked"`
	ErrorType string `json:"errorType"`
	HttpMethod string `json:"httpMethod"`
	Id string `json:"id"`
	Model string `json:"model"`
	ProviderErrorCode string `json:"providerErrorCode"`
	RequestBytes string `json:"requestBytes"`
	RequestPath string `json:"requestPath"`
	RequestPayloadHash string `json:"requestPayloadHash"`
	ResponseBytes string `json:"responseBytes"`
	ResponsePayloadHash string `json:"responsePayloadHash"`
	StartedAt string `json:"startedAt"`
	Status string `json:"status"`
	Streaming bool `json:"streaming"`
	Time string `json:"time"`
	Tokens string `json:"tokens"`
	TraceId string `json:"traceId"`
	UpstreamAccountCode string `json:"upstreamAccountCode"`
	UpstreamAccountGroupCode string `json:"upstreamAccountGroupCode"`
	UpstreamAccountGroupId string `json:"upstreamAccountGroupId"`
	UpstreamAccountGroupName string `json:"upstreamAccountGroupName"`
	UpstreamAccountId string `json:"upstreamAccountId"`
	UpstreamAccountName string `json:"upstreamAccountName"`
}
