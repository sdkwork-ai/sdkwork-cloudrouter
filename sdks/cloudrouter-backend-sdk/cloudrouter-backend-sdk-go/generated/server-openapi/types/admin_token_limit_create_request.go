package types

// AdminTokenLimitCreateRequest contract.
type AdminTokenLimitCreateRequest struct {
	Burst float64 `json:"burst"`
	KeyPrefix string `json:"keyPrefix"`
	Rpd float64 `json:"rpd"`
	Rps float64 `json:"rps"`
	User string `json:"user"`
}
