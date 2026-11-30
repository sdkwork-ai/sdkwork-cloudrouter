package types

// Chain policy input schema exposed by Cloud Router.
type ChainPolicyInput struct {
	Concurrency map[string]interface{} `json:"concurrency"`
	IpAccess map[string]interface{} `json:"ipAccess"`
	PolicyName string `json:"policyName"`
	Stages map[string]interface{} `json:"stages"`
}
