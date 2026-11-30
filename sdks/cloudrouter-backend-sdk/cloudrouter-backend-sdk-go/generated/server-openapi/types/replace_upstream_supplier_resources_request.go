package types

// Replace upstream supplier resources request schema exposed by Cloud Router.
type ReplaceUpstreamSupplierResourcesRequest struct {
	Items []UpstreamResourceEntitlementInput `json:"items"`
}
