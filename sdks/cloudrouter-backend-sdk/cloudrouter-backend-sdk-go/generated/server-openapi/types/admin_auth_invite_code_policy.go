package types


type AdminAuthInviteCodePolicy struct {
	LoginRequired bool `json:"loginRequired"`
	RegisterRequired bool `json:"registerRequired"`
}
