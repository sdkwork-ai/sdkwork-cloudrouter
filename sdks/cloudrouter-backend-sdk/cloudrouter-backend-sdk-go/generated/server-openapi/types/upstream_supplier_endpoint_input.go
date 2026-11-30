package types

// Upstream supplier endpoint input schema exposed by Cloud Router.
type UpstreamSupplierEndpointInput struct {
	BaseUrl string `json:"baseUrl"`
	EndpointCode string `json:"endpointCode"`
	EndpointName string `json:"endpointName"`
	Environment int `json:"environment"`
	Priority int `json:"priority"`
	ProtocolCode string `json:"protocolCode"`
	RegionCode string `json:"regionCode"`
	RoutingWeight int `json:"routingWeight"`
	Status int `json:"status"`
	TimeoutMs int `json:"timeoutMs"`
	VendorCodes []string `json:"vendorCodes"`
}
