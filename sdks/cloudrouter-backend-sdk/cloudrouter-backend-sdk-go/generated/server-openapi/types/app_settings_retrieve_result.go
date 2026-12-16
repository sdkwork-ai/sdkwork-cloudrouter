package types

// App settings retrieve result schema exposed by Cloud Router.
type AppSettingsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
