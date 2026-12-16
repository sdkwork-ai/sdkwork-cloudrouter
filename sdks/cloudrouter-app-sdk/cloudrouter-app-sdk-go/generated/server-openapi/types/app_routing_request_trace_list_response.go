package types

// App routing request trace list response schema exposed by Cloud Router.
type AppRoutingRequestTraceListResponse struct {
	Items []AppRoutingRequestTrace `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
