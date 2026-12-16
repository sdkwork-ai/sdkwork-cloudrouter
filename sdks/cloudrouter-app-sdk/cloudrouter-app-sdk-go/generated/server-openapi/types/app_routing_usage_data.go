package types

// App routing usage data schema exposed by Cloud Router.
type AppRoutingUsageData struct {
	Latency string `json:"latency"`
	Requests string `json:"requests"`
	Time string `json:"time"`
}
