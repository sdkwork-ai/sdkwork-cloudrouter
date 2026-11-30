package types

// Upstream supplier item response schema exposed by Cloud Router.
type UpstreamSupplierItemResponse struct {
	Item UpstreamSupplier `json:"item"`
}
