package types

// Dashboard overview response schema exposed by Cloud Router.
type DashboardOverviewResponse struct {
	Announcements []DashboardAnnouncement `json:"announcements"`
	ChartData []DashboardChartPoint `json:"chartData"`
	ConfigurationDomains []DashboardConfigurationDomain `json:"configurationDomains"`
	ModalityDistribution []DashboardModalityDistribution `json:"modalityDistribution"`
	MultimodalSparkline []DashboardSparklinePoint `json:"multimodalSparkline"`
	PerformanceSparkline []DashboardSparklinePoint `json:"performanceSparkline"`
	RequestSparkline []DashboardSparklinePoint `json:"requestSparkline"`
	Summary DashboardOverviewSummary `json:"summary"`
	TopModels []DashboardTopModel `json:"topModels"`
	Warnings []string `json:"warnings"`
}
