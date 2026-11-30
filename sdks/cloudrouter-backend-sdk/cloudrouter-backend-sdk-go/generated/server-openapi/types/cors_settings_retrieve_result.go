package types

// Cors settings retrieve result schema exposed by Cloud Router.
type CorsSettingsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
