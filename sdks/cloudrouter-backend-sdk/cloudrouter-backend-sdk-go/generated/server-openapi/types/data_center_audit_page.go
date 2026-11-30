package types

// Data center audit page schema exposed by Cloud Router.
type DataCenterAuditPage struct {
	Items []DataCenterAudit `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
