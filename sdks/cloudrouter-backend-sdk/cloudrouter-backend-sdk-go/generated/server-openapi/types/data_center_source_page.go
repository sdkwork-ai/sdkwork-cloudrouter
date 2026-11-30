package types

// Data center source page schema exposed by Cloud Router.
type DataCenterSourcePage struct {
	Items []DataCenterSource `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
