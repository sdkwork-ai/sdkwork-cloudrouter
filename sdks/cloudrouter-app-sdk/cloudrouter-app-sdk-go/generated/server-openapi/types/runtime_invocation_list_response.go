package types

// Runtime invocation list response schema exposed by Cloud Router.
type RuntimeInvocationListResponse struct {
	Items []RuntimeInvocationItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
