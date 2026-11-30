package types

// Currency-scoped admin record cost total.
type AdminRecordCurrencyAmount struct {
	Amount string `json:"amount"`
	Currency string `json:"currency"`
}
