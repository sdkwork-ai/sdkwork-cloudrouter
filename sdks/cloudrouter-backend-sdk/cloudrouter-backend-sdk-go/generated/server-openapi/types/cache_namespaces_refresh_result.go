package types

// Cache namespaces refresh result schema exposed by Cloud Router.
type CacheNamespacesRefreshResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
