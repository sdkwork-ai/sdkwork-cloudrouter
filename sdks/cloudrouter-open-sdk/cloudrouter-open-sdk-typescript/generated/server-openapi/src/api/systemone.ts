import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { TypeSafeSystemOneRequest, TypeSafeSystemOneResponse } from '../types';


export class SystemoneApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** TypeSafe AI System One decision */
  async create(body: TypeSafeSystemOneRequest, requestOptions?: ApiRequestOptions): Promise<TypeSafeSystemOneResponse> {
    return this.client.request<TypeSafeSystemOneResponse>(aiApiPath(`/systemone`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export function createSystemoneApi(client: HttpClient): SystemoneApi {
  return new SystemoneApi(client);
}
