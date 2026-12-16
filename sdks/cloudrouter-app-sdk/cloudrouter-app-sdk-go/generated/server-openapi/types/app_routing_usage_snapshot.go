package types

// App routing usage snapshot schema exposed by Cloud Router.
type AppRoutingUsageSnapshot struct {
	ChartData []AppRoutingUsageData `json:"chartData"`
	ModelStats []AppRoutingModelStats `json:"modelStats"`
}
