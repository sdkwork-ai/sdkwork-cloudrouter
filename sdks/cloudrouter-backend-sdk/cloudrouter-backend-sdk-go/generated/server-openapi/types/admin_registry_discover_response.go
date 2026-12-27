package types

// Discovery preview.
type AdminRegistryDiscoverResponse struct {
	ServiceName string `json:"serviceName"`
	Targets []map[string]interface{} `json:"targets"`
}
