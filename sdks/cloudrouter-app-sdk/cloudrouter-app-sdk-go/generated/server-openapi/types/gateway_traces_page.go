package types

// Gateway traces page schema exposed by Cloud Router.
type GatewayTracesPage struct {
	Items []GatewayTrace `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
