import type { ProviderJsonValue } from './provider-json-value';

/** ElevenLabs instant voice cloning request (`POST /v1/voices/add`); the vendor accepts a multipart/form-data body. */
export interface ElevenLabsVoiceAddRequest {
  /** Optional description stored with the cloned voice. */
  description?: string;
  /** Audio samples used to clone the voice; clean speech without music or second speakers. */
  files: Blob[];
  /** Optional vendor labels attached to the cloned voice. */
  labels?: Record<string, string>;
  /** Display name stored with the cloned voice. */
  name: string;
  /** Ask the vendor to denoise the samples before cloning. */
  remove_background_noise?: boolean;
}
