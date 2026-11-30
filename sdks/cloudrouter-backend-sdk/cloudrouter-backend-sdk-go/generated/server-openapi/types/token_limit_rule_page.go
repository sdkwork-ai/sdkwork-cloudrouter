package types

// TokenLimitRulePage contract.
type TokenLimitRulePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
