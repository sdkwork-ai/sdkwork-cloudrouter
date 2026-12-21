import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { OpenAiImageEditRequest, OpenAiImageGenerationRequest, OpenAiImageVariationRequest } from '../types';


export class ImagesVariationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create image variation */
  async create(body: OpenAiImageVariationRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(aiApiPath(`/images/variations`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export class ImagesGenerationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create image */
  async create(body: OpenAiImageGenerationRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(aiApiPath(`/images/generations`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export class ImagesEditsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create image edit */
  async create(body: OpenAiImageEditRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(aiApiPath(`/images/edits`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export class ImagesApi {
  public readonly edits: ImagesEditsApi;
  public readonly generations: ImagesGenerationsApi;
  public readonly variations: ImagesVariationsApi;

  constructor(client: HttpClient) {
    this.edits = new ImagesEditsApi(client);
    this.generations = new ImagesGenerationsApi(client);
    this.variations = new ImagesVariationsApi(client);
  }

}

export function createImagesApi(client: HttpClient): ImagesApi {
  return new ImagesApi(client);
}
