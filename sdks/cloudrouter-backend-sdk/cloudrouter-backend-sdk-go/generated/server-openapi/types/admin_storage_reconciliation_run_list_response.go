package types

// Admin storage reconciliation run list response schema exposed by Cloud Router.
type AdminStorageReconciliationRunListResponse struct {
	Items []AdminStorageReconciliationRun `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
