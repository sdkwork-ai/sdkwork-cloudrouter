package types

// Upstream supplier recharge overview schema exposed by Cloud Router.
type UpstreamSupplierRechargeOverview struct {
	AccountCode string `json:"accountCode"`
	AccountId string `json:"accountId"`
	Agreement string `json:"agreement"`
	Balance UpstreamRechargeBalance `json:"balance"`
	CurrencyCode string `json:"currencyCode"`
	CustomAmountSupported bool `json:"customAmountSupported"`
	Id string `json:"id"`
	MaxAmount string `json:"maxAmount"`
	MinAmount string `json:"minAmount"`
	Options []UpstreamRechargeOption `json:"options"`
	PointsUnit string `json:"pointsUnit"`
	RefreshedAt string `json:"refreshedAt"`
	SupplierId string `json:"supplierId"`
	SupplierName string `json:"supplierName"`
	SupplierType string `json:"supplierType"`
}
