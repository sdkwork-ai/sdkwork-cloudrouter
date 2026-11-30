package types

// Spaces list result schema exposed by Cloud Router.
type SpacesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
