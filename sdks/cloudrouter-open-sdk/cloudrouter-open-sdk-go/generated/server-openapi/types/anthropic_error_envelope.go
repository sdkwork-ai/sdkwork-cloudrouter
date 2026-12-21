package types

// Error envelope returned by the Anthropic Messages API.
type AnthropicErrorEnvelope struct {
	Error map[string]ProviderJsonValue `json:"error"`
	RequestId string `json:"request_id"`
	Type string `json:"type"`
}
