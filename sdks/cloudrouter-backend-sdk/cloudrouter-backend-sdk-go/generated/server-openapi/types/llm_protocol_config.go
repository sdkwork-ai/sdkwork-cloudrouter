package types

// Llm protocol config schema exposed by Cloud Router.
type LlmProtocolConfig struct {
	BaseUrl string `json:"baseUrl"`
	ProtocolCode string `json:"protocolCode"`
}
