package types

// Collection categories defaults create result schema exposed by Cloud Router.
type CollectionCategoriesDefaultsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
