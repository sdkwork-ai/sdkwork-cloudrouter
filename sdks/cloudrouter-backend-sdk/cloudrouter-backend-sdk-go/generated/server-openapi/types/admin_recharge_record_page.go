package types

// AdminRechargeRecordPage contract.
type AdminRechargeRecordPage struct {
	Items []AdminRechargeRecord `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
