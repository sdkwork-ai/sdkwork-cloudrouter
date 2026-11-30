package types

// Payment provider inventory item schema exposed by Cloud Router.
type PaymentProviderInventoryItem struct {
	Capabilities []string `json:"capabilities"`
	CreatedAt string `json:"createdAt"`
	DisplayName string `json:"displayName"`
	Id string `json:"id"`
	ProviderCode string `json:"providerCode"`
	ProviderType string `json:"providerType"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
	SupportedCountries []string `json:"supportedCountries"`
	SupportedCurrencies []string `json:"supportedCurrencies"`
	UpdatedAt string `json:"updatedAt"`
}
