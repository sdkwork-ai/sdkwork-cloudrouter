package types

// Admin storage garbage collection create request schema exposed by Cloud Router.
type AdminStorageGarbageCollectionCreateRequest struct {
	Criteria map[string]JsonValue `json:"criteria"`
	DryRun bool `json:"dryRun"`
	DryRunSample string `json:"dryRunSample"`
	JobType string `json:"jobType"`
	RetentionWindow string `json:"retentionWindow"`
	Target string `json:"target"`
}
