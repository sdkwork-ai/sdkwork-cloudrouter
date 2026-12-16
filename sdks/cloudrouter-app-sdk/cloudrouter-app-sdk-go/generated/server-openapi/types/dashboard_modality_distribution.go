package types

// Dashboard modality distribution schema exposed by Cloud Router.
type DashboardModalityDistribution struct {
	Modality string `json:"modality"`
	Requests string `json:"requests"`
}
