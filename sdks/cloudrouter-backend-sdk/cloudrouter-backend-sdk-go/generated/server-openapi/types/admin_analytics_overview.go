package types

// Admin analytics overview schema exposed by Cloud Router.
type AdminAnalyticsOverview struct {
	EndTime string `json:"endTime"`
	Insights []AdminAnalyticsInsight `json:"insights"`
	ModalityDistribution []AdminAnalyticsPieItem `json:"modalityDistribution"`
	ModelDistribution []AdminAnalyticsPieItem `json:"modelDistribution"`
	ModelRankings AdminAnalyticsModelRankings `json:"modelRankings"`
	RankingSize int `json:"rankingSize"`
	StartTime string `json:"startTime"`
	Summary AdminAnalyticsSummary `json:"summary"`
	TimeRange string `json:"timeRange"`
	Trend []AdminAnalyticsTrendPoint `json:"trend"`
	UserRankings AdminAnalyticsUserRankings `json:"userRankings"`
}
