import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { ZhipuImageGenerationRequest, ZhipuImageGenerationResponse } from '../types';


export class ImagesZhipuPaasV4ImagesGenerationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Zhipu CogView image generation */
  async create(body: ZhipuImageGenerationRequest, requestOptions?: ApiRequestOptions): Promise<ZhipuImageGenerationResponse> {
    return this.client.request<ZhipuImageGenerationResponse>(`/api/paas/v4/images/generations`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class ImagesZhipuPaasV4ImagesApi {
  public readonly generations: ImagesZhipuPaasV4ImagesGenerationsApi;

  constructor(client: HttpClient) {
    this.generations = new ImagesZhipuPaasV4ImagesGenerationsApi(client);
  }

}

export class ImagesZhipuPaasV4Api {
  public readonly images: ImagesZhipuPaasV4ImagesApi;

  constructor(client: HttpClient) {
    this.images = new ImagesZhipuPaasV4ImagesApi(client);
  }

}

export class ImagesZhipuPaasApi {
  public readonly v4: ImagesZhipuPaasV4Api;

  constructor(client: HttpClient) {
    this.v4 = new ImagesZhipuPaasV4Api(client);
  }

}

export class ImagesZhipuApi {
  public readonly paas: ImagesZhipuPaasApi;

  constructor(client: HttpClient) {
    this.paas = new ImagesZhipuPaasApi(client);
  }

}

export function createImagesZhipuApi(client: HttpClient): ImagesZhipuApi {
  return new ImagesZhipuApi(client);
}
