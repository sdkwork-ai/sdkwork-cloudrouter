package types

// Admin storage quota create request schema exposed by Cloud Router.
type AdminStorageQuotaCreateRequest struct {
	Enforcement string `json:"enforcement"`
	QuotaLimitBytes string `json:"quotaLimitBytes"`
	ScopeId string `json:"scopeId"`
	ScopeType string `json:"scopeType"`
	SingleFileLimitBytes string `json:"singleFileLimitBytes"`
}
