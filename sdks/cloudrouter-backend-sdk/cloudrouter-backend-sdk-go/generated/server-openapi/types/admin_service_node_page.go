package types

// AdminServiceNodePage contract.
type AdminServiceNodePage struct {
	Items []map[string]JsonValue `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
