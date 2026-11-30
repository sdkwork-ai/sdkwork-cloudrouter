package types

// Admin analytics trend point schema exposed by Cloud Router.
type AdminAnalyticsTrendPoint struct {
	Points string `json:"points"`
	Requests string `json:"requests"`
	Time string `json:"time"`
	Tokens string `json:"tokens"`
	Users string `json:"users"`
}
