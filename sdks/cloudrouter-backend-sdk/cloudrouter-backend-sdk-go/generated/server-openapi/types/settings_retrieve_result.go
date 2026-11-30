package types

// Settings retrieve result schema exposed by Cloud Router.
type SettingsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
