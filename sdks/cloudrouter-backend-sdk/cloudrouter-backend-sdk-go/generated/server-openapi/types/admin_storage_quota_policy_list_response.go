package types

// Admin storage quota policy list response schema exposed by Cloud Router.
type AdminStorageQuotaPolicyListResponse struct {
	Items []AdminStorageQuotaPolicy `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
