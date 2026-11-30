package types

// Upstream account group route explanation schema exposed by Cloud Router.
type UpstreamAccountGroupRouteExplanation struct {
	AccountGroupId string `json:"accountGroupId"`
	ApiCode string `json:"apiCode"`
	ApiKeyId string `json:"apiKeyId"`
	BillingMeter string `json:"billingMeter"`
	BlockedReasons []UpstreamRouteExplainIssue `json:"blockedReasons"`
	CandidateCount int `json:"candidateCount"`
	Capability string `json:"capability"`
	CatalogKey string `json:"catalogKey"`
	GroupCode string `json:"groupCode"`
	Id string `json:"id"`
	Model string `json:"model"`
	PricingPlanCode string `json:"pricingPlanCode"`
	Ready bool `json:"ready"`
	ResourceCode string `json:"resourceCode"`
	SelectedCandidates []UpstreamRouteExplainCandidate `json:"selectedCandidates"`
	Source string `json:"source"`
	Warnings []UpstreamRouteExplainIssue `json:"warnings"`
}
