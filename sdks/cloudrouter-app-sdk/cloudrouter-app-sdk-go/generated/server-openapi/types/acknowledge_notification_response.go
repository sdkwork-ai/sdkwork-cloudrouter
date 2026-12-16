package types

// Acknowledge notification response schema exposed by Cloud Router.
type AcknowledgeNotificationResponse struct {
	State string `json:"state"`
	Updated bool `json:"updated"`
}
