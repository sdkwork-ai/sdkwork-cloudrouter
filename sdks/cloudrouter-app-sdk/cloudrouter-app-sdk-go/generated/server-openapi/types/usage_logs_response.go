package types

// Usage logs response schema exposed by Cloud Router.
type UsageLogsResponse struct {
	Items []UsageLogItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
