package types

// Payment provider inventory list response schema exposed by Cloud Router.
type PaymentProviderInventoryListResponse struct {
	Items []PaymentProviderInventoryItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
