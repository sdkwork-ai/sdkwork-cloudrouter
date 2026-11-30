package types

// Admin analytics summary schema exposed by Cloud Router.
type AdminAnalyticsSummary struct {
	ActiveModels string `json:"activeModels"`
	ActiveUsers string `json:"activeUsers"`
	AveragePointsPerRequest string `json:"averagePointsPerRequest"`
	AverageTokensPerRequest string `json:"averageTokensPerRequest"`
	ErrorRate string `json:"errorRate"`
	FailedRequests string `json:"failedRequests"`
	SuccessfulRequests string `json:"successfulRequests"`
	TotalPoints string `json:"totalPoints"`
	TotalRequests string `json:"totalRequests"`
	TotalTokens string `json:"totalTokens"`
	TotalUsers string `json:"totalUsers"`
	UpstreamCost string `json:"upstreamCost"`
}
