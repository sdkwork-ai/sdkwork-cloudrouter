package types

// Admin storage usage list response schema exposed by Cloud Router.
type AdminStorageUsageListResponse struct {
	Items []AdminStorageUsage `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
