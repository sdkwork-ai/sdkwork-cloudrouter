package types

// Routing usage retrieve result schema exposed by Cloud Router.
type RoutingUsageRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
