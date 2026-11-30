package types

// TokenLimitRuleItem contract.
type TokenLimitRuleItem struct {
	Burst float64 `json:"burst"`
	Id string `json:"id"`
	KeyPrefix string `json:"keyPrefix"`
	Rpd float64 `json:"rpd"`
	Rps float64 `json:"rps"`
	Status string `json:"status"`
	User string `json:"user"`
}
