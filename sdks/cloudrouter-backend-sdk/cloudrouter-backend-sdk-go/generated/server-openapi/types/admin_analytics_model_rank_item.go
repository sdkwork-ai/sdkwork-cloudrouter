package types

// Admin analytics model rank item schema exposed by Cloud Router.
type AdminAnalyticsModelRankItem struct {
	AverageTokensPerRequest string `json:"averageTokensPerRequest"`
	CatalogKey string `json:"catalogKey"`
	ErrorRate string `json:"errorRate"`
	Modality string `json:"modality"`
	Model string `json:"model"`
	Points string `json:"points"`
	Rank int `json:"rank"`
	RequestCount string `json:"requestCount"`
	TotalTokens string `json:"totalTokens"`
	UpstreamCost string `json:"upstreamCost"`
	UserCount string `json:"userCount"`
	Vendor string `json:"vendor"`
}
