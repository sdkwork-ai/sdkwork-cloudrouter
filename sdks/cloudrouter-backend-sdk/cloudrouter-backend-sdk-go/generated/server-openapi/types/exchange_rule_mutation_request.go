package types

// Exchange rule mutation request schema exposed by Cloud Router.
type ExchangeRuleMutationRequest struct {
	Rate string `json:"rate"`
	SourceAssetType string `json:"sourceAssetType"`
	Status string `json:"status"`
	TargetAssetType string `json:"targetAssetType"`
}
