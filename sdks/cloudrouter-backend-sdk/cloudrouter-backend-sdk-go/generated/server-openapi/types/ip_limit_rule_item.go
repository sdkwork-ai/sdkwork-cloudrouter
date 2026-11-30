package types

// IpLimitRuleItem contract.
type IpLimitRuleItem struct {
	BlockDuration string `json:"blockDuration"`
	Id string `json:"id"`
	Rpm float64 `json:"rpm"`
	Rps float64 `json:"rps"`
	RuleName string `json:"ruleName"`
	Status string `json:"status"`
	TargetIp string `json:"targetIp"`
}
