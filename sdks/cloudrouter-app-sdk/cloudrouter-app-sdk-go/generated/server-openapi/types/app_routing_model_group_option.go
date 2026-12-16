package types

// App routing model group option schema exposed by Cloud Router.
type AppRoutingModelGroupOption struct {
	GroupCode string `json:"groupCode"`
	GroupId string `json:"groupId"`
	GroupName string `json:"groupName"`
	IsDefault bool `json:"isDefault"`
	Selected bool `json:"selected"`
}
