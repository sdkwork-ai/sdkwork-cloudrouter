package types

// CacheOperationOutcome contract.
type CacheOperationOutcome struct {
	CacheKey string `json:"cacheKey"`
	DeletedEntries string `json:"deletedEntries"`
	InstanceName string `json:"instanceName"`
	Namespace string `json:"namespace"`
	Operation string `json:"operation"`
	RefreshedEntries string `json:"refreshedEntries"`
	Status string `json:"status"`
}
