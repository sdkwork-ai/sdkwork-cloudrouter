package types

// Data center table schema exposed by Cloud Router.
type DataCenterTable struct {
	ColumnCount int `json:"columnCount"`
	Id string `json:"id"`
	Kind string `json:"kind"`
	Name string `json:"name"`
	Owner string `json:"owner"`
	RowCount string `json:"rowCount"`
	UpdatedAt string `json:"updatedAt"`
}
