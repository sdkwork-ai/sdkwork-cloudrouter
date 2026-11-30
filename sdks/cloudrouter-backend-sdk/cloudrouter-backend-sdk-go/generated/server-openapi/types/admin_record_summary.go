package types

// Complete request and consumption totals for one attributed seat.
type AdminRecordSummary struct {
	CacheReadTokens string `json:"cacheReadTokens"`
	Costs []AdminRecordCurrencyAmount `json:"costs"`
	EnterpriseOrderId string `json:"enterpriseOrderId"`
	FirstRequestAt string `json:"firstRequestAt"`
	InputTokens string `json:"inputTokens"`
	LastRequestAt string `json:"lastRequestAt"`
	OutputTokens string `json:"outputTokens"`
	Points string `json:"points"`
	RequestCount string `json:"requestCount"`
	ResolvedSeatRequestCount string `json:"resolvedSeatRequestCount"`
	SeatId string `json:"seatId"`
	TotalTokens string `json:"totalTokens"`
	UnresolvedSeatRequestCount string `json:"unresolvedSeatRequestCount"`
}
