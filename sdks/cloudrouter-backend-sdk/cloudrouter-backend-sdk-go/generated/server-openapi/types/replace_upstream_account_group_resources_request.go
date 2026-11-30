package types

// Replace upstream account group resources request schema exposed by Cloud Router.
type ReplaceUpstreamAccountGroupResourcesRequest struct {
	Items []UpstreamResourceEntitlementInput `json:"items"`
}
