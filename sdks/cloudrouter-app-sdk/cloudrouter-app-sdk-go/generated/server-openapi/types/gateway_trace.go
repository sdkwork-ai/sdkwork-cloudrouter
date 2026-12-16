package types

// Gateway trace schema exposed by Cloud Router.
type GatewayTrace struct {
	Duration string `json:"duration"`
	Endpoint string `json:"endpoint"`
	Id string `json:"id"`
	Ip string `json:"ip"`
	Method string `json:"method"`
	Status int `json:"status"`
	Time string `json:"time"`
	UpstreamAccount string `json:"upstreamAccount"`
}
