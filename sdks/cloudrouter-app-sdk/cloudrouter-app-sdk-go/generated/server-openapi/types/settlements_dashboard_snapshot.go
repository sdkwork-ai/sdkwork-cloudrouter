package types

// Settlements dashboard snapshot schema exposed by Cloud Router.
type SettlementsDashboardSnapshot struct {
	Bills []SettlementBill `json:"bills"`
	ChartData []SettlementChartPoint `json:"chartData"`
}
