package types

// Upstream resource catalog response schema exposed by Cloud Router.
type UpstreamResourceCatalogResponse struct {
	ResourceGroups []UpstreamResourceGroupCatalogItem `json:"resourceGroups"`
	Resources []UpstreamResourceCatalogItem `json:"resources"`
}
