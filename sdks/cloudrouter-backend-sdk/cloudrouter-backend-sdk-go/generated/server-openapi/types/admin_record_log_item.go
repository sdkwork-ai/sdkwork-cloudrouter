package types

// Admin record log item schema exposed by Cloud Router.
type AdminRecordLogItem struct {
	Attribution UsageAttributionView `json:"attribution"`
	BaseInputPrice string `json:"baseInputPrice"`
	BaseOutputPrice string `json:"baseOutputPrice"`
	CacheReadPrice string `json:"cacheReadPrice"`
	CacheReadTokens string `json:"cacheReadTokens"`
	Cost string `json:"cost"`
	Currency string `json:"currency"`
	ErrorCode string `json:"errorCode"`
	ErrorMessage string `json:"errorMessage"`
	ErrorType string `json:"errorType"`
	GatewayRequestId string `json:"gatewayRequestId"`
	Group string `json:"group"`
	HttpMethod string `json:"httpMethod"`
	HttpStatus int `json:"httpStatus"`
	Id string `json:"id"`
	InputTokens string `json:"inputTokens"`
	Ip string `json:"ip"`
	IsStream bool `json:"isStream"`
	MembershipSeatAssignmentId string `json:"membershipSeatAssignmentId"`
	MembershipSeatNo string `json:"membershipSeatNo"`
	MembershipSubscriptionId string `json:"membershipSubscriptionId"`
	MembershipSubscriptionStatus string `json:"membershipSubscriptionStatus"`
	Model string `json:"model"`
	Multiplier string `json:"multiplier"`
	OriginalCurrencyAmount string `json:"originalCurrencyAmount"`
	OriginalCurrencyCode string `json:"originalCurrencyCode"`
	OutputTokens string `json:"outputTokens"`
	Path string `json:"path"`
	Points string `json:"points"`
	PointsPerUnit string `json:"pointsPerUnit"`
	ProviderNativeModel string `json:"providerNativeModel"`
	ReasoningEffort string `json:"reasoningEffort"`
	RegionCode string `json:"regionCode"`
	RequestedModelCatalogKey string `json:"requestedModelCatalogKey"`
	Status string `json:"status"`
	Time string `json:"time"`
	TokenName string `json:"tokenName"`
	TotalTime string `json:"totalTime"`
	Ttft string `json:"ttft"`
	Type string `json:"type"`
	UnitSize string `json:"unitSize"`
	User string `json:"user"`
	UserAgent string `json:"userAgent"`
}
