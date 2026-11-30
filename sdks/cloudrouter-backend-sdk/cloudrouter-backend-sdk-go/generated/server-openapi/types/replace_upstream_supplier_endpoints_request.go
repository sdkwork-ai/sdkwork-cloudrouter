package types

// Replace upstream supplier endpoints request schema exposed by Cloud Router.
type ReplaceUpstreamSupplierEndpointsRequest struct {
	Items []UpstreamSupplierEndpointInput `json:"items"`
}
