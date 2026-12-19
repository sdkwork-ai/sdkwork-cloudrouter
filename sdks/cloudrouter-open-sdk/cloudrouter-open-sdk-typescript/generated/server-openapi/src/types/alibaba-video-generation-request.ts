import type { AlibabaVideoMedia } from './alibaba-video-media';
import type { ProviderJsonValue } from './provider-json-value';

/** Alibaba DashScope Wan and HappyWan video generation request (`POST /api/v1/services/aigc/video-generation/video-synthesis`). */
export interface AlibabaVideoGenerationRequest {
  /** DashScope input envelope. Wan uses `prompt` with `img_url` for image-to-video or reference URLs for reference-to-video; HappyWan accepts `prompt` and/or `media` and addresses media as `图1`, `视频1`, `音频1` in array order. */
  input: { audio_url?: string; img_url?: string; media?: AlibabaVideoMedia[]; negative_prompt?: string; prompt?: string; template?: string; } & Record<string, ProviderJsonValue>;
  /** Alibaba video model id: Wan models such as wan2.7-t2v-2026-06-12, wan2.6-i2v, or wan2.6-r2v; HappyWan models `happywan` (standard), `happywan-prime` (faster, same capability), or `happywan-prime-us`. */
  model: string;
  /** DashScope video processing parameters. */
  parameters?: { audio?: boolean; duration?: number; output_format?: 'mp4' | 'mov'; prompt_extend?: boolean; ratio?: 'adaptive' | '21:9' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16'; reference_task_type?: 'auto' | 'reference' | 'edit' | 'extend'; resolution?: '480P' | '720P' | '1080P'; return_last_frame?: boolean; seed?: number; watermark?: boolean; } & Record<string, ProviderJsonValue>;
}
