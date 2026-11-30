package types

// Oss quotas create result schema exposed by Cloud Router.
type OssQuotasCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
