package types

// Data center source schema exposed by Cloud Router.
type DataCenterSource struct {
	Health string `json:"health"`
	Id string `json:"id"`
	Kind string `json:"kind"`
	LastTestedAt string `json:"lastTestedAt"`
	Name string `json:"name"`
	TableCount string `json:"tableCount"`
}
