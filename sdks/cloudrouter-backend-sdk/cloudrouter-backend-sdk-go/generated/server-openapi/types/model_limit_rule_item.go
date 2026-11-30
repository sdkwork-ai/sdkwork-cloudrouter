package types

// ModelLimitRuleItem contract.
type ModelLimitRuleItem struct {
	AccountGroup string `json:"accountGroup"`
	AccountGroupId string `json:"accountGroupId"`
	AccountGroupName string `json:"accountGroupName"`
	Id string `json:"id"`
	Model string `json:"model"`
	Rpm float64 `json:"rpm"`
	Status string `json:"status"`
	Tpm float64 `json:"tpm"`
}
