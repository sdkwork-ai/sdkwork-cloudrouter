package types


type AdminAuthInviteCodePolicyUpdateRequest struct {
	LoginRequired bool `json:"loginRequired"`
	RegisterRequired bool `json:"registerRequired"`
}
