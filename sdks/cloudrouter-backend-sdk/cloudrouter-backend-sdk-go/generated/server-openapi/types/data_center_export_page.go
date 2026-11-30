package types

// Data center export page schema exposed by Cloud Router.
type DataCenterExportPage struct {
	Items []DataCenterExport `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
