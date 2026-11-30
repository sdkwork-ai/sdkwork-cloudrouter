package types

// Cache instances refresh result schema exposed by Cloud Router.
type CacheInstancesRefreshResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
