package types

// Upstream supplier schema exposed by Cloud Router.
type UpstreamSupplier struct {
	AdapterCode string `json:"adapterCode"`
	BalanceAmount string `json:"balanceAmount"`
	BalanceCurrency string `json:"balanceCurrency"`
	BalanceUpdatedAt string `json:"balanceUpdatedAt"`
	DefaultBaseUrl string `json:"defaultBaseUrl"`
	DefaultVendorCode string `json:"defaultVendorCode"`
	Description string `json:"description"`
	DisplayName string `json:"displayName"`
	DocsUrl string `json:"docsUrl"`
	Environment int `json:"environment"`
	HealthStatus int `json:"healthStatus"`
	Id string `json:"id"`
	ModelBlacklist []UpstreamSupplierModelListEntry `json:"modelBlacklist"`
	ModelWhitelist []UpstreamSupplierModelListEntry `json:"modelWhitelist"`
	ProtocolCode string `json:"protocolCode"`
	Protocols []LlmProtocolConfig `json:"protocols"`
	RegionCode string `json:"regionCode"`
	SortOrder int `json:"sortOrder"`
	Status int `json:"status"`
	SupplierCode string `json:"supplierCode"`
	SupplierName string `json:"supplierName"`
	SupplierType string `json:"supplierType"`
	UpdatedAt string `json:"updatedAt"`
	Uuid string `json:"uuid"`
	Version string `json:"version"`
	WebsiteUrl string `json:"websiteUrl"`
}
