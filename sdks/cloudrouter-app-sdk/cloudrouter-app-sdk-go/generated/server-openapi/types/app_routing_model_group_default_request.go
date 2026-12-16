package types

// App routing model group default request schema exposed by Cloud Router.
type AppRoutingModelGroupDefaultRequest struct {
	AccountGroup string `json:"accountGroup"`
	AccountGroups []string `json:"accountGroups"`
	Modality string `json:"modality"`
	Model string `json:"model"`
	Scope string `json:"scope"`
	VendorCode string `json:"vendorCode"`
}
