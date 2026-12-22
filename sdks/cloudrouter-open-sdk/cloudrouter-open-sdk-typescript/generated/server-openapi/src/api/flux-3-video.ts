import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { BlackForestLabsVideoGenerationRequest, BlackForestLabsVideoGenerationTask } from '../types';


export class Flux3VideoApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Black Forest Labs FLUX 3 video generation */
  async create(body: BlackForestLabsVideoGenerationRequest, requestOptions?: ApiRequestOptions): Promise<BlackForestLabsVideoGenerationTask> {
    return this.client.request<BlackForestLabsVideoGenerationTask>(aiApiPath(`/flux-3-video`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export function createFlux3VideoApi(client: HttpClient): Flux3VideoApi {
  return new Flux3VideoApi(client);
}
