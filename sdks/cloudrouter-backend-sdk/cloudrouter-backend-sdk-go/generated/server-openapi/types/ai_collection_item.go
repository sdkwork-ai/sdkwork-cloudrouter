package types

// Ai collection item schema exposed by Cloud Router.
type AiCollectionItem struct {
	CapabilityIconRef string `json:"capabilityIconRef"`
	CapabilityKey string `json:"capabilityKey"`
	CapabilityName string `json:"capabilityName"`
	CapabilityType string `json:"capabilityType"`
	CapabilityVersion string `json:"capabilityVersion"`
	CollectionId string `json:"collectionId"`
	Config map[string]JsonValue `json:"config"`
	CreatedAt string `json:"createdAt"`
	Enabled bool `json:"enabled"`
	Id string `json:"id"`
	SortOrder int `json:"sortOrder"`
	UpdatedAt string `json:"updatedAt"`
}
