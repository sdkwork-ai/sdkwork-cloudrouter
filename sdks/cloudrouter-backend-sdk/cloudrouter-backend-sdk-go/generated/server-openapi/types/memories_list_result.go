package types

// Memories list result schema exposed by Cloud Router.
type MemoriesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
