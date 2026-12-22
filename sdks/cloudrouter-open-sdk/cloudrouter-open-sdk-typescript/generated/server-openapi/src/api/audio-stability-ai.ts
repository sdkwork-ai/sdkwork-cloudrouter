import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { StabilityAudioRequest } from '../types';


export class AudioStabilityAiAudioStableAudio2TextToAudioApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Stability AI text-to-audio (music and sound effects) */
  async create(body: StabilityAudioRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(`/v2beta/audio/stable-audio-2/text-to-audio`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'multipart/form-data', binaryResponse: true });
  }
}

export class AudioStabilityAiAudioStableAudio2Api {
  public readonly textToAudio: AudioStabilityAiAudioStableAudio2TextToAudioApi;

  constructor(client: HttpClient) {
    this.textToAudio = new AudioStabilityAiAudioStableAudio2TextToAudioApi(client);
  }

}

export class AudioStabilityAiAudioApi {
  public readonly stableAudio2: AudioStabilityAiAudioStableAudio2Api;

  constructor(client: HttpClient) {
    this.stableAudio2 = new AudioStabilityAiAudioStableAudio2Api(client);
  }

}

export class AudioStabilityAiApi {
  public readonly audio: AudioStabilityAiAudioApi;

  constructor(client: HttpClient) {
    this.audio = new AudioStabilityAiAudioApi(client);
  }

}

export function createAudioStabilityAiApi(client: HttpClient): AudioStabilityAiApi {
  return new AudioStabilityAiApi(client);
}
