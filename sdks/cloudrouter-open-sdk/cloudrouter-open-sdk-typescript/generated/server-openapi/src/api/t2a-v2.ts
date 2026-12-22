import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { MinimaxTextToSpeechRequest, MinimaxTextToSpeechResponse } from '../types';


export class T2aV2Api {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** MiniMax speech synthesis */
  async create(body: MinimaxTextToSpeechRequest, requestOptions?: ApiRequestOptions): Promise<MinimaxTextToSpeechResponse> {
    return this.client.request<MinimaxTextToSpeechResponse>(aiApiPath(`/t2a_v2`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export function createT2aV2Api(client: HttpClient): T2aV2Api {
  return new T2aV2Api(client);
}
