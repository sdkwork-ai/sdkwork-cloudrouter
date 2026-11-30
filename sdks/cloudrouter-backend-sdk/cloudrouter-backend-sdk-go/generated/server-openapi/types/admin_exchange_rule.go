package types

// Admin exchange rule schema exposed by Cloud Router.
type AdminExchangeRule struct {
	Id string `json:"id"`
	Rate string `json:"rate"`
	SourceAssetType string `json:"sourceAssetType"`
	Status string `json:"status"`
	TargetAssetType string `json:"targetAssetType"`
}
