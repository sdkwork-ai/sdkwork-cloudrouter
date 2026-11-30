package types

// Upstream supplier auth method input schema exposed by Cloud Router.
type UpstreamSupplierAuthMethodInput struct {
	AuthMethodCode string `json:"authMethodCode"`
	AuthMethodName string `json:"authMethodName"`
	AuthType string `json:"authType"`
	ConfigSchema map[string]JsonValue `json:"configSchema"`
	Priority int `json:"priority"`
	RuntimeAuthConfig map[string]interface{} `json:"runtimeAuthConfig"`
	Status int `json:"status"`
}
