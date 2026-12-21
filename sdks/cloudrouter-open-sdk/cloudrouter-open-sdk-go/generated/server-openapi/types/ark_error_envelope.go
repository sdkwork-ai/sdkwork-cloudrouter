package types

// Error envelope defined by the Volcengine Ark Runtime API.
type ArkErrorEnvelope struct {
	Error map[string]ProviderJsonValue `json:"error"`
}
