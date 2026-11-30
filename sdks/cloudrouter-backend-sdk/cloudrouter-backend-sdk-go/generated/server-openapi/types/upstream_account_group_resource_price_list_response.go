package types

// Upstream account group resource price list response schema exposed by Cloud Router.
type UpstreamAccountGroupResourcePriceListResponse struct {
	Items []UpstreamAccountGroupResourcePrice `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
