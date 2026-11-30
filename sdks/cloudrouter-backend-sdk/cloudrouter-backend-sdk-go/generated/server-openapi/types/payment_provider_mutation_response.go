package types

// Payment provider mutation response schema exposed by Cloud Router.
type PaymentProviderMutationResponse struct {
	Provider map[string]JsonValue `json:"provider"`
}
