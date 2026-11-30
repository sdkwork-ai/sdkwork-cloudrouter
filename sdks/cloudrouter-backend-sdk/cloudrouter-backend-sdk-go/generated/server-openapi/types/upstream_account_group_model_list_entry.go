package types

// Upstream account group model list entry schema exposed by Cloud Router.
type UpstreamAccountGroupModelListEntry struct {
	Models []string `json:"models"`
	VendorCode string `json:"vendorCode"`
}
