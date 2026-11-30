package types

// Upstream supplier auth method schema exposed by Cloud Router.
type UpstreamSupplierAuthMethod struct {
	AuthMethodCode string `json:"authMethodCode"`
	AuthMethodName string `json:"authMethodName"`
	AuthType string `json:"authType"`
	ConfigSchema map[string]JsonValue `json:"configSchema"`
	Id string `json:"id"`
	Priority int `json:"priority"`
	RuntimeAuthConfig map[string]interface{} `json:"runtimeAuthConfig"`
	Status int `json:"status"`
}
