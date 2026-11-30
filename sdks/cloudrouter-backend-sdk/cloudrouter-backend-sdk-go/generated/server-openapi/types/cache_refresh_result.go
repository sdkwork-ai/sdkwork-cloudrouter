package types

// Cache refresh result schema exposed by Cloud Router.
type CacheRefreshResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
