package types

// Update payment provider request schema exposed by Cloud Router.
type UpdatePaymentProviderRequest struct {
	DisplayName string `json:"displayName"`
	DisplayNameI18n map[string]string `json:"displayNameI18n"`
	Reason string `json:"reason"`
	SortOrder string `json:"sortOrder"`
	Status string `json:"status"`
}
