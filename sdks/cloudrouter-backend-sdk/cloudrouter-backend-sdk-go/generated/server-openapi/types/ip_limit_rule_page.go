package types

// IpLimitRulePage contract.
type IpLimitRulePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
