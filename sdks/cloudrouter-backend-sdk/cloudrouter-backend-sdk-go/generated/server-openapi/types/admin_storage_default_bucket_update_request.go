package types

// Admin storage default bucket update request schema exposed by Cloud Router.
type AdminStorageDefaultBucketUpdateRequest struct {
	BucketId string `json:"bucketId"`
	Reason string `json:"reason"`
}
