import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { MinimaxVideoGenerationRequest, MinimaxVideoGenerationTask } from '../types';


export class VideoGenerationApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** MiniMax video generation */
  async create(body: MinimaxVideoGenerationRequest, requestOptions?: ApiRequestOptions): Promise<MinimaxVideoGenerationTask> {
    return this.client.request<MinimaxVideoGenerationTask>(aiApiPath(`/video_generation`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export function createVideoGenerationApi(client: HttpClient): VideoGenerationApi {
  return new VideoGenerationApi(client);
}
