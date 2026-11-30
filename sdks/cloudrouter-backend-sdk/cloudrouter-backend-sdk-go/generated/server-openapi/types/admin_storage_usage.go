package types

// Admin storage usage schema exposed by Cloud Router.
type AdminStorageUsage struct {
	FileCount string `json:"fileCount"`
	Id string `json:"id"`
	ReservedBytes string `json:"reservedBytes"`
	Scope string `json:"scope"`
	ScopeId string `json:"scopeId"`
	ScopeType string `json:"scopeType"`
	SnapshotAt string `json:"snapshotAt"`
	UsedBytes string `json:"usedBytes"`
}
