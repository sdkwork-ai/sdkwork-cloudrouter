package types

// Platform CORS policy document and its layered effective view.
type AdminCorsSettingsResponse struct {
	AppliedAt string `json:"appliedAt"`
	CacheTtlSeconds int `json:"cacheTtlSeconds"`
	Defaults map[string]interface{} `json:"defaults"`
	Deployment map[string]interface{} `json:"deployment"`
	Effective map[string]interface{} `json:"effective"`
	Environment string `json:"environment"`
	EnvironmentOptions []string `json:"environmentOptions"`
	EnvironmentOverride map[string]interface{} `json:"environmentOverride"`
	Origins []map[string]interface{} `json:"origins"`
	ProductionLike bool `json:"productionLike"`
	Version string `json:"version"`
}
