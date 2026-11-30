package types

// AdminModelLimitCreateRequest contract.
type AdminModelLimitCreateRequest struct {
	AccountGroup string `json:"accountGroup"`
	Model string `json:"model"`
	Rpm float64 `json:"rpm"`
	Tpm string `json:"tpm"`
}
