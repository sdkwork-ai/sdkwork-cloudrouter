package types

// Create runtime event request schema exposed by Cloud Router.
type CreateRuntimeEventRequest struct {
	EventSource string `json:"eventSource"`
	EventType string `json:"eventType"`
	Metadata map[string]JsonValue `json:"metadata"`
	PayloadJson map[string]JsonValue `json:"payloadJson"`
	TextDelta string `json:"textDelta"`
}
