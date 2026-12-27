package types

// Official upstream account group plan item schema exposed by Cloud Router.
type OfficialUpstreamAccountGroupPlanItem struct {
	GroupCode string `json:"groupCode"`
	GroupName string `json:"groupName"`
	GroupType string `json:"groupType"`
	VendorCode string `json:"vendorCode"`
	VendorName string `json:"vendorName"`
}
