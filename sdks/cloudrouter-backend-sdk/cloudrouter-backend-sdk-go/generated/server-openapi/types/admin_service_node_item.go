package types

// AdminServiceNodeItem contract.
type AdminServiceNodeItem struct {
	BaseUrl string `json:"baseUrl"`
	DeploymentProfile string `json:"deploymentProfile"`
	Domain string `json:"domain"`
	Domains []string `json:"domains"`
	HealthStatus string `json:"healthStatus"`
	Id string `json:"id"`
	Ip string `json:"ip"`
	Name string `json:"name"`
	Remark string `json:"remark"`
	Status string `json:"status"`
	UpdatedAt string `json:"updatedAt"`
}
