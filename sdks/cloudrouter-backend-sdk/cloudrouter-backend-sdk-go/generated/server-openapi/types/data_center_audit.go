package types

// Data center audit schema exposed by Cloud Router.
type DataCenterAudit struct {
	Action string `json:"action"`
	Actor string `json:"actor"`
	At string `json:"at"`
	Id string `json:"id"`
	Object string `json:"object"`
	Result string `json:"result"`
	RowCount string `json:"rowCount"`
}
