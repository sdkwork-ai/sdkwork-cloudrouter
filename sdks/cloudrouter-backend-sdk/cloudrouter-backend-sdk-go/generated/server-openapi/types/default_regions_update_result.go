package types

// Default regions update result schema exposed by Cloud Router.
type DefaultRegionsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
