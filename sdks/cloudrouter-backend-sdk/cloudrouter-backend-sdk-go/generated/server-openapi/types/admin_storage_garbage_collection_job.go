package types

// Admin storage garbage collection job schema exposed by Cloud Router.
type AdminStorageGarbageCollectionJob struct {
	CandidateCount string `json:"candidateCount"`
	CompletedAt string `json:"completedAt"`
	CreatedAt string `json:"createdAt"`
	DryRun bool `json:"dryRun"`
	Id string `json:"id"`
	JobId string `json:"jobId"`
	JobType string `json:"jobType"`
	Retention string `json:"retention"`
	Status string `json:"status"`
	Target string `json:"target"`
}
