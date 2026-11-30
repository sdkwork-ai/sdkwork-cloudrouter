package types

// Upstream route explain issue schema exposed by Cloud Router.
type UpstreamRouteExplainIssue struct {
	Code string `json:"code"`
	Message string `json:"message"`
	Severity string `json:"severity"`
}
