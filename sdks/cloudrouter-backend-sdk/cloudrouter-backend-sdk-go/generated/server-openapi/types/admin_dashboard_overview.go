package types

// Admin dashboard overview schema exposed by Cloud Router.
type AdminDashboardOverview struct {
	ActiveUsers string `json:"activeUsers"`
	ModelDistribution []AdminDashboardPieChartItem `json:"modelDistribution"`
	Multimodal []AdminDashboardPieChartItem `json:"multimodal"`
	RecentUsage []AdminDashboardRecentUsageItem `json:"recentUsage"`
	Traffic []AdminDashboardTrafficItem `json:"traffic"`
	UserConsumption []AdminDashboardPieChartItem `json:"userConsumption"`
}
