package types

// Routing account groups list result schema exposed by Cloud Router.
type RoutingAccountGroupsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
