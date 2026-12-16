package types

// Create api key request schema exposed by Cloud Router.
type CreateApiKeyRequest struct {
	AccountGroup string `json:"accountGroup"`
	AccountGroups []string `json:"accountGroups"`
	Chain map[string]interface{} `json:"chain"`
	DefaultForRuntime bool `json:"defaultForRuntime"`
	Expires string `json:"expires"`
	GroupRoutingPolicies []map[string]interface{} `json:"groupRoutingPolicies"`
	IpLimit string `json:"ipLimit"`
	IsUnlimitedQuota bool `json:"isUnlimitedQuota"`
	Modalities []string `json:"modalities"`
	Name string `json:"name"`
	Quota string `json:"quota"`
}
