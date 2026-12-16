package types

// App routing supported model entry schema exposed by Cloud Router.
type AppRoutingSupportedModelEntry struct {
	Models []string `json:"models"`
	VendorCode string `json:"vendorCode"`
}
