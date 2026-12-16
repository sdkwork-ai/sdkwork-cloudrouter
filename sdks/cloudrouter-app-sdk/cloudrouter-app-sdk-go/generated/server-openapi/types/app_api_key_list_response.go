package types

// App api key list response schema exposed by Cloud Router.
type AppApiKeyListResponse struct {
	Items []AppApiKeyItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
