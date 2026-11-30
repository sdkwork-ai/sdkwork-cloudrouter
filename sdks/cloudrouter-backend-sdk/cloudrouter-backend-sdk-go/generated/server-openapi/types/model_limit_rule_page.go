package types

// ModelLimitRulePage contract.
type ModelLimitRulePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
