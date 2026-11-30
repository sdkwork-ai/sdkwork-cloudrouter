package types

// Admin storage default bucket list response schema exposed by Cloud Router.
type AdminStorageDefaultBucketListResponse struct {
	Items []AdminStorageDefaultBucket `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
