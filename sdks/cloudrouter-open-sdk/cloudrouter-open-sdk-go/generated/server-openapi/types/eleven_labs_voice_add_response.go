package types

// ElevenLabs instant voice cloning response.
type ElevenLabsVoiceAddResponse struct {
	RequiresVerification bool `json:"requires_verification"`
	VoiceId string `json:"voice_id"`
}
