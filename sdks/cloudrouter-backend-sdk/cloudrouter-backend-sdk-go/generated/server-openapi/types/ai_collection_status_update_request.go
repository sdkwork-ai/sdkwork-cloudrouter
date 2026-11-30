package types

// Ai collection status update request schema exposed by Cloud Router.
type AiCollectionStatusUpdateRequest struct {
	Notes string `json:"notes"`
	PublishStatus string `json:"publishStatus"`
}
