package types

// Admin analytics user rank item schema exposed by Cloud Router.
type AdminAnalyticsUserRankItem struct {
	Email string `json:"email"`
	ModelDistribution []AdminAnalyticsPieItem `json:"modelDistribution"`
	Points string `json:"points"`
	Rank int `json:"rank"`
	RequestCount string `json:"requestCount"`
	TotalTokens string `json:"totalTokens"`
	UserId string `json:"userId"`
	UserName string `json:"userName"`
}
