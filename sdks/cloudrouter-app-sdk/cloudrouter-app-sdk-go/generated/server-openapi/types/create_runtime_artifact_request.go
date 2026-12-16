package types

// Create runtime artifact request schema exposed by Cloud Router.
type CreateRuntimeArtifactRequest struct {
	ArtifactType string `json:"artifactType"`
	ContentJson map[string]JsonValue `json:"contentJson"`
	ContentText string `json:"contentText"`
	Metadata map[string]JsonValue `json:"metadata"`
	MimeType string `json:"mimeType"`
	Name string `json:"name"`
	Resource MediaResource `json:"resource"`
	Sha256 string `json:"sha256"`
	SizeBytes string `json:"sizeBytes"`
	StorageKey string `json:"storageKey"`
}
