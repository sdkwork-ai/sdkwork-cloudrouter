package types

// Admin default region list response schema exposed by Cloud Router.
type AdminDefaultRegionListResponse struct {
	Items []AdminDefaultRegionItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
