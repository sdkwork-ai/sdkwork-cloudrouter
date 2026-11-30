package types

// Ai collection items replace request schema exposed by Cloud Router.
type AiCollectionItemsReplaceRequest struct {
	Items []AiCollectionItemInput `json:"items"`
}
