package types

// AdminIpLimitCreateRequest contract.
type AdminIpLimitCreateRequest struct {
	BlockDuration string `json:"blockDuration"`
	Rpm float64 `json:"rpm"`
	Rps float64 `json:"rps"`
	RuleName string `json:"ruleName"`
	TargetIp string `json:"targetIp"`
}
