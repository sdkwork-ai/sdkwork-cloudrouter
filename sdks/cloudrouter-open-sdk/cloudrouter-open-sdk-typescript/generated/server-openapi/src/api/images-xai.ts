import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { XaiImageEditRequest, XaiImageGenerationRequest, XaiImageGenerationResponse } from '../types';


export class ImagesXaiV1ImagesGenerationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** xAI Grok Imagine image generation */
  async create(body: XaiImageGenerationRequest, requestOptions?: ApiRequestOptions): Promise<XaiImageGenerationResponse> {
    return this.client.request<XaiImageGenerationResponse>(`/xai/v1/images/generations`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class ImagesXaiV1ImagesEditsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** xAI Grok Imagine image edit */
  async create(body: XaiImageEditRequest, requestOptions?: ApiRequestOptions): Promise<XaiImageGenerationResponse> {
    return this.client.request<XaiImageGenerationResponse>(`/xai/v1/images/edits`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class ImagesXaiV1ImagesApi {
  public readonly edits: ImagesXaiV1ImagesEditsApi;
  public readonly generations: ImagesXaiV1ImagesGenerationsApi;

  constructor(client: HttpClient) {
    this.edits = new ImagesXaiV1ImagesEditsApi(client);
    this.generations = new ImagesXaiV1ImagesGenerationsApi(client);
  }

}

export class ImagesXaiV1Api {
  public readonly images: ImagesXaiV1ImagesApi;

  constructor(client: HttpClient) {
    this.images = new ImagesXaiV1ImagesApi(client);
  }

}

export class ImagesXaiApi {
  public readonly v1: ImagesXaiV1Api;

  constructor(client: HttpClient) {
    this.v1 = new ImagesXaiV1Api(client);
  }

}

export function createImagesXaiApi(client: HttpClient): ImagesXaiApi {
  return new ImagesXaiApi(client);
}
