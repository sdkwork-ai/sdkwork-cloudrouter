package types

// Media checksum schema exposed by Cloud Router.
type MediaChecksum struct {
	Algorithm string `json:"algorithm"`
	Value string `json:"value"`
}
