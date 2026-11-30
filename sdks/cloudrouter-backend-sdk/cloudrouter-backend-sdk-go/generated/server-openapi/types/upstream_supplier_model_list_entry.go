package types

// Upstream supplier model list entry schema exposed by Cloud Router.
type UpstreamSupplierModelListEntry struct {
	Models []string `json:"models"`
	VendorCode string `json:"vendorCode"`
}
