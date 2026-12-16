package types

// Runtime artifact list response schema exposed by Cloud Router.
type RuntimeArtifactListResponse struct {
	Items []RuntimeArtifactItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
