import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { OpenAiDeepSeekWebFetchRequest, OpenAiDeepSeekWebSearchRequest } from '../types';


export class ToolFetchApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Fetch a web page */
  async create(body: OpenAiDeepSeekWebFetchRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(aiApiPath(`/tools/fetch`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export class ToolApi {
  private client: HttpClient;
  public readonly fetch: ToolFetchApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.fetch = new ToolFetchApi(client);
  }


/** Search the web */
  async search(body: OpenAiDeepSeekWebSearchRequest, requestOptions?: ApiRequestOptions): Promise<Blob> {
    return this.client.request<Blob>(aiApiPath(`/tools/search`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', binaryResponse: true });
  }
}

export function createToolApi(client: HttpClient): ToolApi {
  return new ToolApi(client);
}
