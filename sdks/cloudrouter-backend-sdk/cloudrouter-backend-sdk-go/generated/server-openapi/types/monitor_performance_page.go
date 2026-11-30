package types

// MonitorPerformancePage contract.
type MonitorPerformancePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
