package types

// Upstream account schema exposed by Cloud Router.
type UpstreamAccount struct {
	AccountCode string `json:"accountCode"`
	AccountName string `json:"accountName"`
	AccountType string `json:"accountType"`
	AuthMethodCode string `json:"authMethodCode"`
	ContractCostMultiplier string `json:"contractCostMultiplier"`
	DefaultBaseUrl string `json:"defaultBaseUrl"`
	Environment int `json:"environment"`
	ExternalAccountId string `json:"externalAccountId"`
	GroupIds []string `json:"groupIds"`
	HealthStatus int `json:"healthStatus"`
	Id string `json:"id"`
	MockEnabled bool `json:"mockEnabled"`
	PreferredEndpointId string `json:"preferredEndpointId"`
	Protocols []LlmProtocolConfig `json:"protocols"`
	QuotaLimit string `json:"quotaLimit"`
	QuotaUsed string `json:"quotaUsed"`
	RegionCode string `json:"regionCode"`
	RpmLimit string `json:"rpmLimit"`
	Status int `json:"status"`
	SupplierCode string `json:"supplierCode"`
	SupplierId string `json:"supplierId"`
	TimeoutMs int `json:"timeoutMs"`
	UpdatedAt string `json:"updatedAt"`
	UpstreamBalanceAmount string `json:"upstreamBalanceAmount"`
	UpstreamBalanceCurrency string `json:"upstreamBalanceCurrency"`
	Uuid string `json:"uuid"`
	Version string `json:"version"`
}
