package types

// Replaces the defaults and the selected environment override.
type AdminCorsSettingsUpdateRequest struct {
	ClearEnvironmentOverride bool `json:"clearEnvironmentOverride"`
	Defaults map[string]interface{} `json:"defaults"`
	Environment string `json:"environment"`
	EnvironmentOverride map[string]interface{} `json:"environmentOverride"`
	ExpectedVersion string `json:"expectedVersion"`
}
