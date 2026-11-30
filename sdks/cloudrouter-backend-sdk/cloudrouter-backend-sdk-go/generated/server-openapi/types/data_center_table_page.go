package types

// Data center table page schema exposed by Cloud Router.
type DataCenterTablePage struct {
	Items []DataCenterTable `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
