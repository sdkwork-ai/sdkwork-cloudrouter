package types

// AdminFirewallRuleCreateRequest contract.
type AdminFirewallRuleCreateRequest struct {
	Reason string `json:"reason"`
	Type string `json:"type"`
	Value string `json:"value"`
}
