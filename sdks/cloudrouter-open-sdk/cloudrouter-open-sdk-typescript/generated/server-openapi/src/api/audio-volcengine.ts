import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { OpenAiSpeechCreateRequest } from '../types';


export class AudioVolcengineV3AudioSpeechApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Volcengine create speech */
  async create(body: OpenAiSpeechCreateRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(`/api/v3/audio/speech`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export class AudioVolcengineV3AudioApi {
  public readonly speech: AudioVolcengineV3AudioSpeechApi;

  constructor(client: HttpClient) {
    this.speech = new AudioVolcengineV3AudioSpeechApi(client);
  }

}

export class AudioVolcengineV3Api {
  public readonly audio: AudioVolcengineV3AudioApi;

  constructor(client: HttpClient) {
    this.audio = new AudioVolcengineV3AudioApi(client);
  }

}

export class AudioVolcengineApi {
  public readonly v3: AudioVolcengineV3Api;

  constructor(client: HttpClient) {
    this.v3 = new AudioVolcengineV3Api(client);
  }

}

export function createAudioVolcengineApi(client: HttpClient): AudioVolcengineApi {
  return new AudioVolcengineApi(client);
}
