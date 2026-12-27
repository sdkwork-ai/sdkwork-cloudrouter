package types

// Default upstream account initialization item schema exposed by Cloud Router.
type DefaultUpstreamAccountInitializationItem struct {
	AccountCode string `json:"accountCode"`
	AccountName string `json:"accountName"`
	GroupCodes []string `json:"groupCodes"`
	Status string `json:"status"`
	SupplierCode string `json:"supplierCode"`
	SupplierType string `json:"supplierType"`
	VendorCode string `json:"vendorCode"`
	VendorName string `json:"vendorName"`
}
