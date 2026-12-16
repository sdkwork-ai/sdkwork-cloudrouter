package types

// App routing api key list response schema exposed by Cloud Router.
type AppRoutingApiKeyListResponse struct {
	Items []AppRoutingApiKey `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
