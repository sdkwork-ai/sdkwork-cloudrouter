import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { OpenAiModerationCreateRequest } from '../types';


export class ModerationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create moderation */
  async create(body: OpenAiModerationCreateRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(aiApiPath(`/moderations`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export function createModerationsApi(client: HttpClient): ModerationsApi {
  return new ModerationsApi(client);
}
