package types

// Packages create result schema exposed by Cloud Router.
type PackagesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
