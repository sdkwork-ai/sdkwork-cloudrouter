package types

// Overview retrieve result schema exposed by Cloud Router.
type OverviewRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
