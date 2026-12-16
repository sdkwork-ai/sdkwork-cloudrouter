package types

// App routing api key schema exposed by Cloud Router.
type AppRoutingApiKey struct {
	AccountGroups []AppRoutingApiKeyAccountGroup `json:"accountGroups"`
	CreatedAt string `json:"createdAt"`
	DisplayKey string `json:"displayKey"`
	Id string `json:"id"`
	Name string `json:"name"`
	Status string `json:"status"`
	TotalUsage string `json:"totalUsage"`
}
