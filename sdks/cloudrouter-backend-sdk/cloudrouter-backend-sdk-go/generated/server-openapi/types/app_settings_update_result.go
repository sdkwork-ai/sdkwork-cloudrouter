package types

// App settings update result schema exposed by Cloud Router.
type AppSettingsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
