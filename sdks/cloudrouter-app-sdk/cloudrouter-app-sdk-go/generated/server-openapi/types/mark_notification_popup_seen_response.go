package types

// Mark notification popup seen response schema exposed by Cloud Router.
type MarkNotificationPopupSeenResponse struct {
	State string `json:"state"`
	Updated bool `json:"updated"`
}
