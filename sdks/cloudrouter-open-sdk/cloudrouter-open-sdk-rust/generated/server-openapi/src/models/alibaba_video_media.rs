use serde::{Deserialize, Serialize};

/// HappyWan media entry. Reference media are counted per type in array order, so the first `reference_image` is `图1`, the first `reference_video` is `视频1`, and the first `reference_audio` is `音频1`.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AlibabaVideoMedia {
    /// Media kind: `first_frame`/`last_frame` (one image each), `reference_image` (up to 50), `reference_video` (up to 10, 45 seconds combined), or `reference_audio` (up to 10, 45 seconds combined).
    pub r#type: String,

    /// Public HTTP(S) URL, OSS temporary URL, or `data:<mime>;base64,<data>` payload. Images are at most 30 MB, videos at most 200 MB (mp4/mov, 2 to 45 seconds each), and audio at most 15 MB (wav/mp3, 2 to 45 seconds each).
    pub url: String,
}
