package types

// Collection categories update result schema exposed by Cloud Router.
type CollectionCategoriesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
