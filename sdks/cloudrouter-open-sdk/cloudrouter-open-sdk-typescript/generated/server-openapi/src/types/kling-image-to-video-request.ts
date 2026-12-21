import type { ProviderJsonValue } from './provider-json-value';

/** Kling-compatible kling image to video request schema exposed by Cloud Router vendor routing. */
export interface KlingImageToVideoRequest {
  /** Requested aspect ratio. */
  aspect_ratio?: string;
  /** Optional callback URL. */
  callback_url?: string;
  /** Prompt guidance scale. */
  cfg_scale?: number;
  /** Requested video duration in seconds. */
  duration?: number;
  /** Required source image URL or asset reference for image-to-video. */
  image: string;
  /** Optional ending image URL or asset reference. */
  image_tail?: string;
  /** Generation mode. */
  mode?: string;
  /** Kling model identifier. */
  model?: string;
  /** Negative prompt. */
  negative_prompt?: string;
  /** Optional motion prompt for the source image. */
  prompt?: string;
}
