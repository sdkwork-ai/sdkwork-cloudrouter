import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { KlingImageGenerationRequest, KlingImageGenerationTask } from '../types';


export class ImagesKlingV1ImagesGenerationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Kling image generation */
  async create(body: KlingImageGenerationRequest, requestOptions?: ApiRequestOptions): Promise<KlingImageGenerationTask> {
    return this.client.request<KlingImageGenerationTask>(`/kling/v1/images/generations`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class ImagesKlingV1ImagesApi {
  public readonly generations: ImagesKlingV1ImagesGenerationsApi;

  constructor(client: HttpClient) {
    this.generations = new ImagesKlingV1ImagesGenerationsApi(client);
  }

}

export class ImagesKlingV1Api {
  public readonly images: ImagesKlingV1ImagesApi;

  constructor(client: HttpClient) {
    this.images = new ImagesKlingV1ImagesApi(client);
  }

}

export class ImagesKlingApi {
  public readonly v1: ImagesKlingV1Api;

  constructor(client: HttpClient) {
    this.v1 = new ImagesKlingV1Api(client);
  }

}

export function createImagesKlingApi(client: HttpClient): ImagesKlingApi {
  return new ImagesKlingApi(client);
}
