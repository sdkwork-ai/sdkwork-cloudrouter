package types

// AdminAuthSettingsUpdateRequest contract.
type AdminAuthSettingsUpdateRequest struct {
	InviteCodePolicy AdminAuthInviteCodePolicyUpdateRequest `json:"inviteCodePolicy"`
	LeftRailMode string `json:"leftRailMode"`
	LoginMethods []string `json:"loginMethods"`
	OauthLoginEnabled bool `json:"oauthLoginEnabled"`
	OauthProviders []string `json:"oauthProviders"`
	OauthRegion string `json:"oauthRegion"`
	QrLoginEnabled bool `json:"qrLoginEnabled"`
	QrLoginType string `json:"qrLoginType"`
	RecoveryMethods []string `json:"recoveryMethods"`
	RegisterMethods []string `json:"registerMethods"`
	VerificationPolicy map[string]JsonValue `json:"verificationPolicy"`
	Wechat map[string]JsonValue `json:"wechat"`
}
