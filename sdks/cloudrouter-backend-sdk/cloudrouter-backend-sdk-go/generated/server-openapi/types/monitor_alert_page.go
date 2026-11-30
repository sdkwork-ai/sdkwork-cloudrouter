package types

// MonitorAlertPage contract.
type MonitorAlertPage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
