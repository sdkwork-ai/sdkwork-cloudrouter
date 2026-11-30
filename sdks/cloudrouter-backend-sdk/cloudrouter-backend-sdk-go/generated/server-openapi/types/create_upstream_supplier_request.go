package types

// Create upstream supplier request schema exposed by Cloud Router.
type CreateUpstreamSupplierRequest struct {
	AdapterCode string `json:"adapterCode"`
	DefaultBaseUrl string `json:"defaultBaseUrl"`
	DefaultVendorCode string `json:"defaultVendorCode"`
	Description string `json:"description"`
	DisplayName string `json:"displayName"`
	DocsUrl string `json:"docsUrl"`
	Environment int `json:"environment"`
	ModelBlacklist []UpstreamSupplierModelListEntry `json:"modelBlacklist"`
	ModelWhitelist []UpstreamSupplierModelListEntry `json:"modelWhitelist"`
	Protocols []LlmProtocolConfig `json:"protocols"`
	RegionCode string `json:"regionCode"`
	SortOrder int `json:"sortOrder"`
	Status int `json:"status"`
	SupplierCode string `json:"supplierCode"`
	SupplierName string `json:"supplierName"`
	SupplierType string `json:"supplierType"`
	WebsiteUrl string `json:"websiteUrl"`
}
