package types

// Routing model groups retrieve result schema exposed by Cloud Router.
type RoutingModelGroupsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
