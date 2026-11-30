package types

// Admin dashboard pie chart item schema exposed by Cloud Router.
type AdminDashboardPieChartItem struct {
	Color string `json:"color"`
	Name string `json:"name"`
	Value float64 `json:"value"`
}
