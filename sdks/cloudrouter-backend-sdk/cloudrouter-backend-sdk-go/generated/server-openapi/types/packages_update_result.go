package types

// Packages update result schema exposed by Cloud Router.
type PackagesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
