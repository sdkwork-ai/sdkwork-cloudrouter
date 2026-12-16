package types

// App routing account group list response schema exposed by Cloud Router.
type AppRoutingAccountGroupListResponse struct {
	Items []AppRoutingAccountGroup `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
