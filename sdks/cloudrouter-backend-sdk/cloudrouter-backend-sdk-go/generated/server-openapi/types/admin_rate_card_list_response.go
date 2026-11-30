package types

// Admin rate card list response schema exposed by Cloud Router.
type AdminRateCardListResponse struct {
	Items []AdminRateCard `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
