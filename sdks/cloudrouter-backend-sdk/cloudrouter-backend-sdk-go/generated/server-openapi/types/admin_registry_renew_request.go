package types

// Renew lease.
type AdminRegistryRenewRequest struct {
	LeaseTtlSeconds int `json:"leaseTtlSeconds"`
}
