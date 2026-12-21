use serde::{Deserialize, Serialize};

/// Alibaba DashScope Wan and HappyWan video generation request (`POST /api/v1/services/aigc/video-generation/video-synthesis`).
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AlibabaVideoGenerationRequest {
    /// DashScope input envelope. Wan uses `prompt` with `img_url` for image-to-video or reference URLs for reference-to-video; HappyWan accepts `prompt` and/or `media` and addresses media as `图1`, `视频1`, `音频1` in array order.
    pub input: std::collections::HashMap<String, String>,

    /// Alibaba video model id: Wan models such as wan2.7-t2v-2026-06-12, wan2.6-i2v, or wan2.6-r2v; HappyWan models `happywan` (standard), `happywan-prime` (faster, same capability), or `happywan-prime-us`.
    pub model: String,

    /// DashScope video processing parameters.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parameters: Option<std::collections::HashMap<String, String>>,
}
