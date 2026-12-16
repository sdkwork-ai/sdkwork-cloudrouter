package types

// Notification list response schema exposed by Cloud Router.
type NotificationListResponse struct {
	Items []NotificationItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
