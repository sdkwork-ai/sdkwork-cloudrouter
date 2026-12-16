package types

// App routing model groups schema exposed by Cloud Router.
type AppRoutingModelGroups struct {
	Groups []AppRoutingModelGroupOption `json:"groups"`
	Model string `json:"model"`
}
