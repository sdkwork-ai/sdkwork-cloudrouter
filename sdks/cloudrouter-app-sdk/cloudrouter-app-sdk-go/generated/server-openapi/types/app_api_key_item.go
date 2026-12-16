package types

// Updated API key metadata. Secret material is never returned by update operations.
type AppApiKeyItem struct {
	AccountGroup string `json:"accountGroup"`
	AccountGroupName string `json:"accountGroupName"`
	AccountGroups []string `json:"accountGroups"`
	Created string `json:"created"`
	DefaultForRuntime bool `json:"defaultForRuntime"`
	Expires string `json:"expires"`
	GroupBindings []map[string]interface{} `json:"groupBindings"`
	Id string `json:"id"`
	IpLimit string `json:"ipLimit"`
	MaskedKey string `json:"maskedKey"`
	Modalities []string `json:"modalities"`
	Name string `json:"name"`
	Quota string `json:"quota"`
	Rate string `json:"rate"`
	RawKey string `json:"rawKey"`
	Status string `json:"status"`
	UsedQuota string `json:"usedQuota"`
}
