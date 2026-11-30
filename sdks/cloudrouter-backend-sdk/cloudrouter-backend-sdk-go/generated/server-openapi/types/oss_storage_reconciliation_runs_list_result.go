package types

// Oss storage reconciliation runs list result schema exposed by Cloud Router.
type OssStorageReconciliationRunsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
