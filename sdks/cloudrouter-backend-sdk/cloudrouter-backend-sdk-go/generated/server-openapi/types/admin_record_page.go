package types

// Admin record page schema exposed by Cloud Router.
type AdminRecordPage struct {
	Items []AdminRecordLogItem `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
