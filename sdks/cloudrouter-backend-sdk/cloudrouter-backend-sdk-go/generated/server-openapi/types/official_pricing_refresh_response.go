package types

// Official pricing refresh response schema exposed by Cloud Router.
type OfficialPricingRefreshResponse struct {
	CatalogVersion string `json:"catalogVersion"`
	Changed bool `json:"changed"`
	DeprecatedPriceSettingCount int `json:"deprecatedPriceSettingCount"`
	Mode string `json:"mode"`
	ModelCount int `json:"modelCount"`
	PriceBookCount int `json:"priceBookCount"`
	PriceCount int `json:"priceCount"`
	RateCount int `json:"rateCount"`
	RemovedPriceSettingCount int `json:"removedPriceSettingCount"`
	RestoredPriceSettingCount int `json:"restoredPriceSettingCount"`
	SnapshotId string `json:"snapshotId"`
	Source string `json:"source"`
	SyncRunId string `json:"syncRunId"`
	Synced bool `json:"synced"`
	VendorCount int `json:"vendorCount"`
}
