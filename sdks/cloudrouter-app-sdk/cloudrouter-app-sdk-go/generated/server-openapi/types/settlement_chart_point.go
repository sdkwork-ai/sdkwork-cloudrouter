package types

// Settlement chart point schema exposed by Cloud Router.
type SettlementChartPoint struct {
	Audio MediaResource `json:"audio"`
	Day string `json:"day"`
	Image MediaResource `json:"image"`
	Music MediaResource `json:"music"`
	Text string `json:"text"`
	Video MediaResource `json:"video"`
}
