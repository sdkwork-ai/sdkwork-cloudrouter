package types

// Admin storage garbage collection job list response schema exposed by Cloud Router.
type AdminStorageGarbageCollectionJobListResponse struct {
	Items []AdminStorageGarbageCollectionJob `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
