package types

// Paged registry instances.
type AdminRegistryInstancePage struct {
	Items []AdminRegistryInstanceItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
