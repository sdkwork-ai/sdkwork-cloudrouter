package types

// App api key reveal response schema exposed by Cloud Router.
type AppApiKeyRevealResponse struct {
	Item AppApiKeyItem `json:"item"`
	RawKey string `json:"rawKey"`
}
