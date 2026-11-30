package types

// Ai collection item input schema exposed by Cloud Router.
type AiCollectionItemInput struct {
	CapabilityIconRef string `json:"capabilityIconRef"`
	CapabilityKey string `json:"capabilityKey"`
	CapabilityName string `json:"capabilityName"`
	CapabilityType string `json:"capabilityType"`
	CapabilityVersion string `json:"capabilityVersion"`
	Config map[string]JsonValue `json:"config"`
	Enabled bool `json:"enabled"`
	SortOrder int `json:"sortOrder"`
}
