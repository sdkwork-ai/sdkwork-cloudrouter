package types

// Registration result.
type AdminRegistryRegistration struct {
	Endpoint string `json:"endpoint"`
	ExpiresAtMs int `json:"expiresAtMs"`
	InstanceId string `json:"instanceId"`
	LeaseId string `json:"leaseId"`
}
