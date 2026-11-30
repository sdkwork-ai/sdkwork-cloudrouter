package types

// Replace upstream account group resource prices request schema exposed by Cloud Router.
type ReplaceUpstreamAccountGroupResourcePricesRequest struct {
	Items []UpstreamAccountGroupResourcePriceInput `json:"items"`
}
