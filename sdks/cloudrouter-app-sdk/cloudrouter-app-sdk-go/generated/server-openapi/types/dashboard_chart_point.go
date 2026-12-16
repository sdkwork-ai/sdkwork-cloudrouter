package types

// Dashboard chart point schema exposed by Cloud Router.
type DashboardChartPoint struct {
	AudioWhisper float64 `json:"audio (Whisper)"`
	AudioWhisperCost float64 `json:"audio (Whisper) cost"`
	ImageMidjourneyDALLE float64 `json:"image (Midjourney/DALL-E)"`
	ImageMidjourneyDALLECost float64 `json:"image (Midjourney/DALL-E) cost"`
	LlmText float64 `json:"llm (Text)"`
	LlmTextCost float64 `json:"llm (Text) cost"`
	MusicSuno float64 `json:"music (Suno)"`
	MusicSunoCost float64 `json:"music (Suno) cost"`
	Time string `json:"time"`
	VideoRunwaySora float64 `json:"video (Runway/Sora)"`
	VideoRunwaySoraCost float64 `json:"video (Runway/Sora) cost"`
}
