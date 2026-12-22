import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { ViduAudioGenerationTask, ViduTextToAudioRequest, ViduTimingToAudioRequest } from '../types';


export class AudioViduV2Timing2audioApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu timing to audio */
  async create(body: ViduTimingToAudioRequest, requestOptions?: ApiRequestOptions): Promise<ViduAudioGenerationTask> {
    return this.client.request<ViduAudioGenerationTask>(`/ent/v2/timing2audio`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class AudioViduV2Text2audioApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu text to audio */
  async create(body: ViduTextToAudioRequest, requestOptions?: ApiRequestOptions): Promise<ViduAudioGenerationTask> {
    return this.client.request<ViduAudioGenerationTask>(`/ent/v2/text2audio`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class AudioViduV2Api {
  public readonly text2audio: AudioViduV2Text2audioApi;
  public readonly timing2audio: AudioViduV2Timing2audioApi;

  constructor(client: HttpClient) {
    this.text2audio = new AudioViduV2Text2audioApi(client);
    this.timing2audio = new AudioViduV2Timing2audioApi(client);
  }

}

export class AudioViduApi {
  public readonly v2: AudioViduV2Api;

  constructor(client: HttpClient) {
    this.v2 = new AudioViduV2Api(client);
  }

}

export function createAudioViduApi(client: HttpClient): AudioViduApi {
  return new AudioViduApi(client);
}
