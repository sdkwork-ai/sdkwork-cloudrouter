package types

// AdminRuntimeRegionSettingsUpdateRequest contract.
type AdminRuntimeRegionSettingsUpdateRequest struct {
	CurrentRegionCode string `json:"currentRegionCode"`
	CurrentRegionName string `json:"currentRegionName"`
	Remark string `json:"remark"`
}
