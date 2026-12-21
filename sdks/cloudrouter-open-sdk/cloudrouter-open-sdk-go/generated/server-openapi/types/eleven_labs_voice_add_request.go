package types

// ElevenLabs instant voice cloning request (`POST /v1/voices/add`); the vendor accepts a multipart/form-data body.
type ElevenLabsVoiceAddRequest struct {
	Description string `json:"description"`
	Files [][]byte `json:"files"`
	Labels map[string]string `json:"labels"`
	Name string `json:"name"`
	RemoveBackgroundNoise bool `json:"remove_background_noise"`
}
