package types

// Upstream resource entitlement schema exposed by Cloud Router.
type UpstreamResourceEntitlement struct {
	GrantType string `json:"grantType"`
	Id string `json:"id"`
	Priority int `json:"priority"`
	ResourceCode string `json:"resourceCode"`
	ResourceGroupCode string `json:"resourceGroupCode"`
	Status int `json:"status"`
}
