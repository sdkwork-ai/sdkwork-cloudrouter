package types

// Replace upstream account resources request schema exposed by Cloud Router.
type ReplaceUpstreamAccountResourcesRequest struct {
	Items []UpstreamResourceEntitlementInput `json:"items"`
}
