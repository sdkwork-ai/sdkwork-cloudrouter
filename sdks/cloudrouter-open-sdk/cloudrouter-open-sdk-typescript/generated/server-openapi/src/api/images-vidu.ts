import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { ViduImageGenerationTask, ViduReferenceToImageRequest } from '../types';


export class ImagesViduV2Reference2imageApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu reference to image */
  async create(body: ViduReferenceToImageRequest, requestOptions?: ApiRequestOptions): Promise<ViduImageGenerationTask> {
    return this.client.request<ViduImageGenerationTask>(`/ent/v2/reference2image`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class ImagesViduV2Api {
  public readonly reference2image: ImagesViduV2Reference2imageApi;

  constructor(client: HttpClient) {
    this.reference2image = new ImagesViduV2Reference2imageApi(client);
  }

}

export class ImagesViduApi {
  public readonly v2: ImagesViduV2Api;

  constructor(client: HttpClient) {
    this.v2 = new ImagesViduV2Api(client);
  }

}

export function createImagesViduApi(client: HttpClient): ImagesViduApi {
  return new ImagesViduApi(client);
}
