package types

// Data center tables list result schema exposed by Cloud Router.
type DataCenterTablesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
