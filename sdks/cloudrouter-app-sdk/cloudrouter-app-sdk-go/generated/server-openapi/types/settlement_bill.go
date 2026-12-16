package types

// Settlement bill schema exposed by Cloud Router.
type SettlementBill struct {
	EndDate string `json:"endDate"`
	Id string `json:"id"`
	Period string `json:"period"`
	StartDate string `json:"startDate"`
	Status string `json:"status"`
	TotalCost string `json:"totalCost"`
	TotalTokens string `json:"totalTokens"`
}
