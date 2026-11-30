package types

// Admin storage reconciliation create request schema exposed by Cloud Router.
type AdminStorageReconciliationCreateRequest struct {
	BucketId string `json:"bucketId"`
	DryRun bool `json:"dryRun"`
	ProviderId string `json:"providerId"`
	Reason string `json:"reason"`
	RunType string `json:"runType"`
}
