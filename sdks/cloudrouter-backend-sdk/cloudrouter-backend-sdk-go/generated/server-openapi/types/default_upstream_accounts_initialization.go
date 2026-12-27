package types

// Default upstream accounts initialization schema exposed by Cloud Router.
type DefaultUpstreamAccountsInitialization struct {
	AccountsCreated int `json:"accountsCreated"`
	AccountsSkipped int `json:"accountsSkipped"`
	GroupsCreated int `json:"groupsCreated"`
	GroupsSkipped int `json:"groupsSkipped"`
	Items []DefaultUpstreamAccountInitializationItem `json:"items"`
	Locale string `json:"locale"`
	SuppliersCreated int `json:"suppliersCreated"`
	SuppliersSkipped int `json:"suppliersSkipped"`
	SuppliersTotal int `json:"suppliersTotal"`
	SuppliersUpdated int `json:"suppliersUpdated"`
}
