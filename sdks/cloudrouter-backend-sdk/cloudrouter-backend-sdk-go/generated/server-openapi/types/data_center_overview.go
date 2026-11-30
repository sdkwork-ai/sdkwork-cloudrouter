package types

// Data center overview schema exposed by Cloud Router.
type DataCenterOverview struct {
	PendingExports string `json:"pendingExports"`
	Sources string `json:"sources"`
	SuccessRate string `json:"successRate"`
	Tables string `json:"tables"`
	TodayInstances string `json:"todayInstances"`
}
