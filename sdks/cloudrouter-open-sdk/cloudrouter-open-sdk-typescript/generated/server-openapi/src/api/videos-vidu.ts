import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { ViduImageToVideoRequest, ViduReferenceToVideoRequest, ViduStartEndToVideoRequest, ViduTaskCreationsResponse, ViduTemplateRequest, ViduTemplateTask, ViduTextToVideoRequest, ViduVideoGenerationTask } from '../types';


export class VideosViduV2Text2videoApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu text to video */
  async create(body: ViduTextToVideoRequest, requestOptions?: ApiRequestOptions): Promise<ViduVideoGenerationTask> {
    return this.client.request<ViduVideoGenerationTask>(`/ent/v2/text2video`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosViduV2TemplateApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu create template video */
  async create(body: ViduTemplateRequest, requestOptions?: ApiRequestOptions): Promise<ViduTemplateTask> {
    return this.client.request<ViduTemplateTask>(`/ent/v2/template`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosViduV2TasksCreationsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu get task creations */
  async list(taskId: string, requestOptions?: ApiRequestOptions): Promise<ViduTaskCreationsResponse> {
    return this.client.request<ViduTaskCreationsResponse>(`/ent/v2/tasks/${serializePathParameter(taskId, { name: 'task_id', style: 'simple', explode: false })}/creations`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class VideosViduV2TasksApi {
  public readonly creations: VideosViduV2TasksCreationsApi;

  constructor(client: HttpClient) {
    this.creations = new VideosViduV2TasksCreationsApi(client);
  }

}

export class VideosViduV2StartEnd2videoApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu start-end to video */
  async create(body: ViduStartEndToVideoRequest, requestOptions?: ApiRequestOptions): Promise<ViduVideoGenerationTask> {
    return this.client.request<ViduVideoGenerationTask>(`/ent/v2/start-end2video`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosViduV2Reference2videoApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu reference to video */
  async create(body: ViduReferenceToVideoRequest, requestOptions?: ApiRequestOptions): Promise<ViduVideoGenerationTask> {
    return this.client.request<ViduVideoGenerationTask>(`/ent/v2/reference2video`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosViduV2Img2videoApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Vidu image to video */
  async create(body: ViduImageToVideoRequest, requestOptions?: ApiRequestOptions): Promise<ViduVideoGenerationTask> {
    return this.client.request<ViduVideoGenerationTask>(`/ent/v2/img2video`, { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class VideosViduV2Api {
  public readonly img2video: VideosViduV2Img2videoApi;
  public readonly reference2video: VideosViduV2Reference2videoApi;
  public readonly startEnd2video: VideosViduV2StartEnd2videoApi;
  public readonly tasks: VideosViduV2TasksApi;
  public readonly template: VideosViduV2TemplateApi;
  public readonly text2video: VideosViduV2Text2videoApi;

  constructor(client: HttpClient) {
    this.img2video = new VideosViduV2Img2videoApi(client);
    this.reference2video = new VideosViduV2Reference2videoApi(client);
    this.startEnd2video = new VideosViduV2StartEnd2videoApi(client);
    this.tasks = new VideosViduV2TasksApi(client);
    this.template = new VideosViduV2TemplateApi(client);
    this.text2video = new VideosViduV2Text2videoApi(client);
  }

}

export class VideosViduApi {
  public readonly v2: VideosViduV2Api;

  constructor(client: HttpClient) {
    this.v2 = new VideosViduV2Api(client);
  }

}

export function createVideosViduApi(client: HttpClient): VideosViduApi {
  return new VideosViduApi(client);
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
