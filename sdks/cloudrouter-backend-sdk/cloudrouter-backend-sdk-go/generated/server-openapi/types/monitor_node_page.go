package types

// MonitorNodePage contract.
type MonitorNodePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
