import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { AlibabaSpeechRequest, AlibabaSpeechResponse } from '../types';


export class AudioAlibabaV1ServicesAigcMultimodalGenerationGenerationApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Alibaba Qwen TTS speech synthesis */
  async create(body: AlibabaSpeechRequest, requestOptions?: ApiRequestOptions): Promise<AlibabaSpeechResponse> {
    return this.client.request<AlibabaSpeechResponse>(`/api/v1/services/aigc/multimodal-generation/generation`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class AudioAlibabaV1ServicesAigcMultimodalGenerationApi {
  public readonly generation: AudioAlibabaV1ServicesAigcMultimodalGenerationGenerationApi;

  constructor(client: HttpClient) {
    this.generation = new AudioAlibabaV1ServicesAigcMultimodalGenerationGenerationApi(client);
  }

}

export class AudioAlibabaV1ServicesAigcApi {
  public readonly multimodalGeneration: AudioAlibabaV1ServicesAigcMultimodalGenerationApi;

  constructor(client: HttpClient) {
    this.multimodalGeneration = new AudioAlibabaV1ServicesAigcMultimodalGenerationApi(client);
  }

}

export class AudioAlibabaV1ServicesApi {
  public readonly aigc: AudioAlibabaV1ServicesAigcApi;

  constructor(client: HttpClient) {
    this.aigc = new AudioAlibabaV1ServicesAigcApi(client);
  }

}

export class AudioAlibabaV1Api {
  public readonly services: AudioAlibabaV1ServicesApi;

  constructor(client: HttpClient) {
    this.services = new AudioAlibabaV1ServicesApi(client);
  }

}

export class AudioAlibabaApi {
  public readonly v1: AudioAlibabaV1Api;

  constructor(client: HttpClient) {
    this.v1 = new AudioAlibabaV1Api(client);
  }

}

export function createAudioAlibabaApi(client: HttpClient): AudioAlibabaApi {
  return new AudioAlibabaApi(client);
}
