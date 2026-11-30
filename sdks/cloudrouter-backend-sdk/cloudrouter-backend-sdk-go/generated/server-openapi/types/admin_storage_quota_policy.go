package types

// Admin storage quota policy schema exposed by Cloud Router.
type AdminStorageQuotaPolicy struct {
	CreatedAt string `json:"createdAt"`
	Enforcement string `json:"enforcement"`
	Id string `json:"id"`
	QuotaLimitBytes string `json:"quotaLimitBytes"`
	ScopeId string `json:"scopeId"`
	ScopeType string `json:"scopeType"`
	SingleFileLimitBytes string `json:"singleFileLimitBytes"`
	Status string `json:"status"`
	UpdatedAt string `json:"updatedAt"`
	UsedBytes string `json:"usedBytes"`
}
