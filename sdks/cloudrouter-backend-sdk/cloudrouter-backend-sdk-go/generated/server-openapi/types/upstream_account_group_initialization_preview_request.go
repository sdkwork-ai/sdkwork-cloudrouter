package types

// Upstream account group initialization preview request schema exposed by Cloud Router.
type UpstreamAccountGroupInitializationPreviewRequest struct {
	ExistingModels []map[string]interface{} `json:"existingModels"`
	GroupType string `json:"groupType"`
	VendorCodes []string `json:"vendorCodes"`
}
