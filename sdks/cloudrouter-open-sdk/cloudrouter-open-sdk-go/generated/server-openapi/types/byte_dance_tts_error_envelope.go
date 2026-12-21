package types

// Error body defined by the ByteDance OpenSpeech TTS API.
type ByteDanceTtsErrorEnvelope struct {
	Code int `json:"code"`
	Message string `json:"message"`
	Reqid string `json:"reqid"`
}
