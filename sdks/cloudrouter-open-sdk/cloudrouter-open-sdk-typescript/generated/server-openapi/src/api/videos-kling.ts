import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { KlingAvatarCreateRequest, KlingImageToVideoRequest, KlingMotionControlRequest, KlingVideoGenerationRequest, KlingVideoGenerationTask } from '../types';


export class VideosKlingV1VideosMotionControlApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Kling create motion control video */
  async create(body: KlingMotionControlRequest, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/kling/v1/videos/motion-control`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosKlingV1VideosImage2videoApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Kling image to video */
  async create(body: KlingImageToVideoRequest, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/kling/v1/videos/image2video`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }

/** Kling retrieve image-to-video generation */
  async retrieve(taskId: string, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/kling/v1/videos/image2video/${serializePathParameter(taskId, { name: 'task_id', style: 'simple', explode: false })}`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class VideosKlingV1VideosGenerationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Kling video generation */
  async create(body: KlingVideoGenerationRequest, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/kling/v1/videos/generations`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }

/** Kling retrieve video generation */
  async retrieve(taskId: string, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/kling/v1/videos/generations/${serializePathParameter(taskId, { name: 'task_id', style: 'simple', explode: false })}`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class VideosKlingV1VideosAvatarApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Kling create avatar video */
  async create(body: KlingAvatarCreateRequest, requestOptions?: ApiRequestOptions): Promise<KlingVideoGenerationTask> {
    return this.client.request<KlingVideoGenerationTask>(`/kling/v1/videos/avatar`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosKlingV1VideosApi {
  public readonly avatar: VideosKlingV1VideosAvatarApi;
  public readonly generations: VideosKlingV1VideosGenerationsApi;
  public readonly image2video: VideosKlingV1VideosImage2videoApi;
  public readonly motionControl: VideosKlingV1VideosMotionControlApi;

  constructor(client: HttpClient) {
    this.avatar = new VideosKlingV1VideosAvatarApi(client);
    this.generations = new VideosKlingV1VideosGenerationsApi(client);
    this.image2video = new VideosKlingV1VideosImage2videoApi(client);
    this.motionControl = new VideosKlingV1VideosMotionControlApi(client);
  }

}

export class VideosKlingV1Api {
  public readonly videos: VideosKlingV1VideosApi;

  constructor(client: HttpClient) {
    this.videos = new VideosKlingV1VideosApi(client);
  }

}

export class VideosKlingApi {
  public readonly v1: VideosKlingV1Api;

  constructor(client: HttpClient) {
    this.v1 = new VideosKlingV1Api(client);
  }

}

export function createVideosKlingApi(client: HttpClient): VideosKlingApi {
  return new VideosKlingApi(client);
}



interface PathParameterSpec {
  name: string;
  style: string;
  explode: boolean;
}

function serializePathParameter(value: unknown, spec: PathParameterSpec): string {
  if (value === undefined || value === null) {
    return '';
  }

  const style = spec.style || 'simple';
  if (Array.isArray(value)) {
    return serializePathArray(spec.name, value, style, spec.explode);
  }
  if (typeof value === 'object') {
    return serializePathObject(spec.name, value as Record<string, unknown>, style, spec.explode);
  }
  return pathPrefix(spec.name, style, false) + encodePathValue(serializePathPrimitive(value));
}

function serializePathArray(name: string, values: unknown[], style: string, explode: boolean): string {
  const serialized = values
    .filter((item) => item !== undefined && item !== null)
    .map((item) => encodePathValue(serializePathPrimitive(item)));
  if (serialized.length === 0) {
    return pathPrefix(name, style, false);
  }
  if (style === 'matrix') {
    return explode
      ? serialized.map((item) => `;${name}=${item}`).join('')
      : `;${name}=${serialized.join(',')}`;
  }
  return pathPrefix(name, style, false) + serialized.join(explode ? '.' : ',');
}

function serializePathObject(name: string, value: Record<string, unknown>, style: string, explode: boolean): string {
  const entries = Object.entries(value).filter(([, entryValue]) => entryValue !== undefined && entryValue !== null);
  if (entries.length === 0) {
    return pathPrefix(name, style, true);
  }
  if (style === 'matrix') {
    return explode
      ? entries.map(([key, entryValue]) => `;${encodePathValue(key)}=${encodePathValue(serializePathPrimitive(entryValue))}`).join('')
      : `;${name}=${entries.flatMap(([key, entryValue]) => [encodePathValue(key), encodePathValue(serializePathPrimitive(entryValue))]).join(',')}`;
  }
  const serialized = explode
    ? entries.map(([key, entryValue]) => `${encodePathValue(key)}=${encodePathValue(serializePathPrimitive(entryValue))}`).join(style === 'label' ? '.' : ',')
    : entries.flatMap(([key, entryValue]) => [encodePathValue(key), encodePathValue(serializePathPrimitive(entryValue))]).join(',');
  return pathPrefix(name, style, true) + serialized;
}

function pathPrefix(name: string, style: string, _objectValue: boolean): string {
  if (style === 'label') return '.';
  if (style === 'matrix') return `;${name}`;
  return '';
}

function encodePathValue(value: string): string {
  return encodeURIComponent(value);
}

function serializePathPrimitive(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}
