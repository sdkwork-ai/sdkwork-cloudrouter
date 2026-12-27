package types

// Register an instance.
type AdminRegistryRegisterRequest struct {
	Endpoint string `json:"endpoint"`
	InstanceId string `json:"instanceId"`
	LeaseTtlSeconds int `json:"leaseTtlSeconds"`
	Metadata map[string]string `json:"metadata"`
	Priority int `json:"priority"`
	Region string `json:"region"`
	ServiceName string `json:"serviceName"`
	Version string `json:"version"`
	Weight int `json:"weight"`
	Zone string `json:"zone"`
}
