package types

// Runtime event list response schema exposed by Cloud Router.
type RuntimeEventListResponse struct {
	Items []RuntimeEventItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
