package types

// Packages list result schema exposed by Cloud Router.
type PackagesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
