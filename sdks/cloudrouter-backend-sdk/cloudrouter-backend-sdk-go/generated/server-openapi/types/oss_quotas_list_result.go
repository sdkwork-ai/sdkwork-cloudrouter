package types

// Oss quotas list result schema exposed by Cloud Router.
type OssQuotasListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
