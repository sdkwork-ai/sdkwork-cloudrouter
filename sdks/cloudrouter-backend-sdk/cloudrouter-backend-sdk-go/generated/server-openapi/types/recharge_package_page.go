package types

// RechargePackagePage contract.
type RechargePackagePage struct {
	Items []AdminRechargePackage `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
