package types

// Error envelope returned by the Google Gemini API.
type GoogleGeminiErrorEnvelope struct {
	Error map[string]ProviderJsonValue `json:"error"`
}
