package types

// Oss usage list result schema exposed by Cloud Router.
type OssUsageListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
