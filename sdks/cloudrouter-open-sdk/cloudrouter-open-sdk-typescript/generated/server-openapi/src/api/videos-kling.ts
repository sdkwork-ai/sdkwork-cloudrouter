import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { KlingMotionControlRequest, KlingVideoGenerationTask } from '../types';


export class VideosKlingKling26Api {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Kling create motion control video */
  async create(body: KlingMotionControlRequest, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/motion-control/kling-2.6`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosKlingApi {
  public readonly kling26: VideosKlingKling26Api;

  constructor(client: HttpClient) {
    this.kling26 = new VideosKlingKling26Api(client);
  }

}

export function createVideosKlingApi(client: HttpClient): VideosKlingApi {
  return new VideosKlingApi(client);
}
