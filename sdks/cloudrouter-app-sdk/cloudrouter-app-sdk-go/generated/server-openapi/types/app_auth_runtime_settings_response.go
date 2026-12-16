package types

// App auth runtime settings response schema exposed by Cloud Router.
type AppAuthRuntimeSettingsResponse struct {
	AccountScopePolicy map[string]interface{} `json:"accountScopePolicy"`
	InviteCodePolicy map[string]interface{} `json:"inviteCodePolicy"`
	LeftRailMode string `json:"leftRailMode"`
	LoginMethods []string `json:"loginMethods"`
	OauthLoginEnabled bool `json:"oauthLoginEnabled"`
	OauthProviders []string `json:"oauthProviders"`
	OauthRegion string `json:"oauthRegion"`
	QrLoginEnabled bool `json:"qrLoginEnabled"`
	QrLoginType string `json:"qrLoginType"`
	RecoveryMethods []string `json:"recoveryMethods"`
	RegisterMethods []string `json:"registerMethods"`
	VerificationPolicy map[string]interface{} `json:"verificationPolicy"`
}
