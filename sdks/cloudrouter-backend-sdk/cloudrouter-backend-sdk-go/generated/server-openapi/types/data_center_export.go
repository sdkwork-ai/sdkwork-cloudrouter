package types

// Data center export schema exposed by Cloud Router.
type DataCenterExport struct {
	DatasetName string `json:"datasetName"`
	ExpiresAt string `json:"expiresAt"`
	Id string `json:"id"`
	RequestedBy string `json:"requestedBy"`
	RowCount string `json:"rowCount"`
	Status string `json:"status"`
}
