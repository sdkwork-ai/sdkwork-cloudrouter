package types

// HappyWan media entry. Reference media are counted per type in array order, so the first `reference_image` is `图1`, the first `reference_video` is `视频1`, and the first `reference_audio` is `音频1`.
type AlibabaVideoMedia struct {
	Type string `json:"type"`
	Url string `json:"url"`
}
