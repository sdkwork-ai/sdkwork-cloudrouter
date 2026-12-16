package types

// Update settings notifications request schema exposed by Cloud Router.
type UpdateSettingsNotificationsRequest struct {
	ApiMonitor bool `json:"apiMonitor"`
	BillReminder bool `json:"billReminder"`
	QuotaWarning bool `json:"quotaWarning"`
}
