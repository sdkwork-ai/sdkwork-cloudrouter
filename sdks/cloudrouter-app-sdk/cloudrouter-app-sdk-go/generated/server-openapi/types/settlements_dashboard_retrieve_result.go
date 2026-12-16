package types

// Settlements dashboard retrieve result schema exposed by Cloud Router.
type SettlementsDashboardRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
