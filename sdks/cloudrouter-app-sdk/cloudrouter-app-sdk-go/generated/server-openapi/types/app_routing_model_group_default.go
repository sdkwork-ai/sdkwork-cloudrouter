package types

// App routing model group default schema exposed by Cloud Router.
type AppRoutingModelGroupDefault struct {
	AccountGroupCode string `json:"accountGroupCode"`
	AccountGroupId string `json:"accountGroupId"`
	AccountGroupName string `json:"accountGroupName"`
	Modality string `json:"modality"`
	Model string `json:"model"`
	Priority int `json:"priority"`
	Scope string `json:"scope"`
	VendorCode string `json:"vendorCode"`
}
