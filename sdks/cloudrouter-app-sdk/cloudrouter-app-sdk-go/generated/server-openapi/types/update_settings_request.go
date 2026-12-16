package types

// Update settings request schema exposed by Cloud Router.
type UpdateSettingsRequest struct {
	Language string `json:"language"`
	Notifications UpdateSettingsNotificationsRequest `json:"notifications"`
	Timezone string `json:"timezone"`
	WebhookUrl string `json:"webhookUrl"`
}
