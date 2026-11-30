package types

// Replace upstream supplier auth methods request schema exposed by Cloud Router.
type ReplaceUpstreamSupplierAuthMethodsRequest struct {
	Items []UpstreamSupplierAuthMethodInput `json:"items"`
}
