package types

// Create upstream account request schema exposed by Cloud Router.
type CreateUpstreamAccountRequest struct {
	AccountCode string `json:"accountCode"`
	AccountName string `json:"accountName"`
	AccountType string `json:"accountType"`
	ApiKey string `json:"apiKey"`
	AuthMethodCode string `json:"authMethodCode"`
	ContractCostMultiplier string `json:"contractCostMultiplier"`
	DefaultBaseUrl string `json:"defaultBaseUrl"`
	Environment int `json:"environment"`
	ExternalAccountId string `json:"externalAccountId"`
	Memberships []CreateUpstreamAccountMembershipInput `json:"memberships"`
	MockEnabled bool `json:"mockEnabled"`
	PreferredEndpointId string `json:"preferredEndpointId"`
	Protocols []LlmProtocolConfig `json:"protocols"`
	QuotaLimit string `json:"quotaLimit"`
	RegionCode string `json:"regionCode"`
	RpmLimit string `json:"rpmLimit"`
	Status int `json:"status"`
	SupplierId string `json:"supplierId"`
	TimeoutMs int `json:"timeoutMs"`
	UpstreamBalanceCurrency string `json:"upstreamBalanceCurrency"`
}
