package types

// Upstream resource entitlement input schema exposed by Cloud Router.
type UpstreamResourceEntitlementInput struct {
	GrantType string `json:"grantType"`
	Priority int `json:"priority"`
	ResourceCode string `json:"resourceCode"`
	ResourceGroupCode string `json:"resourceGroupCode"`
	Status int `json:"status"`
}
