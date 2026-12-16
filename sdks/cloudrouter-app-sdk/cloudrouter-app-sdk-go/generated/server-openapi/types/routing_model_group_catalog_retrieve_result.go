package types

// Routing model group catalog retrieve result schema exposed by Cloud Router.
type RoutingModelGroupCatalogRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
