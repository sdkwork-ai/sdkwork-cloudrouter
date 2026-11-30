package types

// Collections retrieve result schema exposed by Cloud Router.
type CollectionsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
