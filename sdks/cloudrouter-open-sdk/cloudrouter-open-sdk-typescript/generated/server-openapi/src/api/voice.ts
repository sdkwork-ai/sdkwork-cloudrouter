import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { ElevenLabsVoiceAddRequest, ElevenLabsVoiceAddResponse } from '../types';


export class VoiceAddApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create an instant voice clone */
  async create(body: ElevenLabsVoiceAddRequest, requestOptions?: ApiRequestOptions): Promise<ElevenLabsVoiceAddResponse> {
    return this.client.request<ElevenLabsVoiceAddResponse>(aiApiPath(`/voices/add`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'multipart/form-data' });
  }
}

export class VoiceApi {
  public readonly add: VoiceAddApi;

  constructor(client: HttpClient) {
    this.add = new VoiceAddApi(client);
  }

}

export function createVoiceApi(client: HttpClient): VoiceApi {
  return new VoiceApi(client);
}
