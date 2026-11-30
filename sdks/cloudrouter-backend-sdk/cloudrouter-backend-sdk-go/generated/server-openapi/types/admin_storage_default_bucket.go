package types

// Admin storage default bucket schema exposed by Cloud Router.
type AdminStorageDefaultBucket struct {
	BucketId string `json:"bucketId"`
	BucketName string `json:"bucketName"`
	Id string `json:"id"`
	LogicalScope string `json:"logicalScope"`
	ProviderCode string `json:"providerCode"`
	ProviderId string `json:"providerId"`
	ProviderType string `json:"providerType"`
	Reason string `json:"reason"`
	Region string `json:"region"`
	Status string `json:"status"`
	UpdatedAt string `json:"updatedAt"`
}
