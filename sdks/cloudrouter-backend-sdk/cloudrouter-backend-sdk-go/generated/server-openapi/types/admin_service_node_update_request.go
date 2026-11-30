package types

// AdminServiceNodeUpdateRequest contract.
type AdminServiceNodeUpdateRequest struct {
	BaseUrl string `json:"baseUrl"`
	DeploymentProfile string `json:"deploymentProfile"`
	Domain string `json:"domain"`
	Domains []string `json:"domains"`
	Ip string `json:"ip"`
	Name string `json:"name"`
	Remark string `json:"remark"`
}
