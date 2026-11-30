package types

// FirewallRulePage contract.
type FirewallRulePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
