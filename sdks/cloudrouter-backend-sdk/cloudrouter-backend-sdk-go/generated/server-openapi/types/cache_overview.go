package types

// CacheOverview contract.
type CacheOverview struct {
	Instances []map[string]JsonValue `json:"instances"`
	NamespacePolicies []map[string]JsonValue `json:"namespacePolicies"`
	Summary map[string]JsonValue `json:"summary"`
}
