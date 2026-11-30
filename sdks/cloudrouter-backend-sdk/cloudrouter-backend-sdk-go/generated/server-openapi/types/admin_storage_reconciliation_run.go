package types

// Admin storage reconciliation run schema exposed by Cloud Router.
type AdminStorageReconciliationRun struct {
	BucketId string `json:"bucketId"`
	BucketName string `json:"bucketName"`
	CompletedAt string `json:"completedAt"`
	DryRun bool `json:"dryRun"`
	Id string `json:"id"`
	IssueCount string `json:"issueCount"`
	Issues string `json:"issues"`
	ProviderCode string `json:"providerCode"`
	ProviderId string `json:"providerId"`
	RunId string `json:"runId"`
	RunType string `json:"runType"`
	Scope string `json:"scope"`
	StartedAt string `json:"startedAt"`
	Status string `json:"status"`
}
