package types

// Oss storage reconciliation runs create result schema exposed by Cloud Router.
type OssStorageReconciliationRunsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
