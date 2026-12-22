import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { MiniMaxMusicGenerationRequest, MiniMaxMusicGenerationResponse } from '../types';


export class MusicGenerationApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Minimax create music generation */
  async create(body: MiniMaxMusicGenerationRequest, requestOptions?: ApiRequestOptions): Promise<MiniMaxMusicGenerationResponse> {
    return this.client.request<MiniMaxMusicGenerationResponse>(aiApiPath(`/music_generation`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export function createMusicGenerationApi(client: HttpClient): MusicGenerationApi {
  return new MusicGenerationApi(client);
}
