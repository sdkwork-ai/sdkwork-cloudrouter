import type { ProviderJsonValue } from './provider-json-value';

/** ElevenLabs instant voice cloning response. */
export interface ElevenLabsVoiceAddResponse {
  /** Whether the vendor still requires verification before the voice can be used. */
  requires_verification?: boolean;
  /** Identifier of the cloned voice; use it as the `voice_id` path parameter on text-to-speech. */
  voice_id: string;
}
