/**
 * Cloud Router host implementation of the Agents creative "Agent 模式" port.
 *
 * The Agents workbench owns the creative page; the host owns the agent
 * runtime. `createPlaygroundAgentGenerationPort` maps the composer snapshot
 * onto the managed Agents turn runtime (whose tool loop invokes the media
 * tools) and projects its streamed progress and tool artifacts onto the
 * `agentGeneration` contract both sides agree on. The legacy runtime-callback
 * runner is retained only as an injectable test seam.
 *
 * The mapping helpers are exported for unit tests: they are the contract
 * between the composer settings and the runtime invocation.
 */
import type { AgentsPlaygroundRuntime } from '@sdkwork/agents-pc-playground';
import {
  readMediaResource,
  readMediaResourceUrl,
  type CloudRouterMediaResource,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

import { translatePlaygroundAgentError } from './playgroundGenerationService.ts';
import { runPlaygroundAgentTurn } from './playgroundAgentTurnRuntime.ts';
import type {
  GenerationAgentRunCreateInput,
  GenerationAgentRunCreateResult,
  PlaygroundGenerationArtifact,
  PlaygroundGenerationConfig,
  PlaygroundHistoryItem,
  PlaygroundReferenceAssetInput,
  PlaygroundReferenceAssetKind,
  PlaygroundReferenceAssetMode,
  PlaygroundReferenceAssetRole,
  PlaygroundReferenceImageInput,
} from './playgroundTypes.ts';

/** The runner shape the Agents workbench expects (derived from its runtime type). */
export type PlaygroundAgentGenerationRunner = NonNullable<
  AgentsPlaygroundRuntime['agentGeneration']
>;

type AgentGenerationUpdate = Parameters<PlaygroundAgentGenerationRunner>[1] extends (
  update: infer TUpdate,
) => void
  ? TUpdate
  : never;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function readMediaUrl(value: unknown): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  for (const key of ['publicUrl', 'url', 'uri', 'objectBlobId', 'id']) {
    const url = readString(value[key]);
    if (url) {
      return url;
    }
  }
  return undefined;
}

function kindFromModality(modality: string | undefined): 'image' | 'video' | 'audio' {
  const normalized = (modality ?? '').trim().toLowerCase();
  if (normalized.includes('video')) {
    return 'video';
  }
  if (normalized.includes('audio') || normalized.includes('music') || normalized.includes('sfx')
    || normalized.includes('voice') || normalized.includes('sound')) {
    return 'audio';
  }
  return 'image';
}

function kindFromHistoryType(type: string | undefined): 'image' | 'video' | 'audio' {
  const normalized = (type ?? '').trim().toLowerCase();
  if (normalized === 'video') {
    return 'video';
  }
  if (normalized === 'audio' || normalized === 'music' || normalized === 'sfx') {
    return 'audio';
  }
  return 'image';
}

function compactConfig(settings: Record<string, unknown>): PlaygroundGenerationConfig | undefined {
  // The composer snapshot uses picker-facing names (ratio / duration / count /
  // audio / voiceId / imageWidth / imageHeight). Map them onto the runtime
  // invocation's serialized asset config so the agent's media tools receive
  // the same knobs the user chose.
  const imageWidth = readNumber(settings.imageWidth);
  const imageHeight = readNumber(settings.imageHeight);
  const size = imageWidth && imageHeight
    ? `${Math.trunc(imageWidth)}x${Math.trunc(imageHeight)}`
    : undefined;
  const config = Object.fromEntries(
    Object.entries({
      aspectRatio: readString(settings.ratio) === '智能' ? undefined : readString(settings.ratio),
      resolution: readString(settings.resolution),
      durationSeconds: readNumber(settings.duration),
      imageCount: readNumber(settings.count),
      loop: readBoolean(settings.loop),
      promptInfluence: readNumber(settings.promptInfluence),
      size,
      syncAudioVideo: readBoolean(settings.audio),
      voice: readString(settings.voiceId),
    }).filter(([, value]) => value !== undefined),
  );
  return Object.keys(config).length > 0 ? config as unknown as PlaygroundGenerationConfig : undefined;
}

function readReferenceKind(value: unknown, mimeType?: string): PlaygroundReferenceAssetKind | undefined {
  const normalized = readString(value)?.toLowerCase();
  if (normalized === 'image' || normalized === 'audio' || normalized === 'video') {
    return normalized;
  }
  if (normalized === 'voice' || normalized === 'music' || normalized === 'sfx') {
    return 'audio';
  }
  const mime = (mimeType ?? '').toLowerCase();
  if (mime.startsWith('image/')) {
    return 'image';
  }
  if (mime.startsWith('video/')) {
    return 'video';
  }
  if (mime.startsWith('audio/')) {
    return 'audio';
  }
  return undefined;
}

function normalizeReferenceResource(
  value: unknown,
  kind: PlaygroundReferenceAssetKind,
): CloudRouterMediaResource | undefined {
  const direct = readMediaResource(value);
  if (direct) {
    return direct;
  }
  if (!isRecord(value)) {
    return undefined;
  }
  const url = readString(value.publicUrl)
    ?? readString(value.url)
    ?? readString(value.uri)
    ?? readString(value.dataUrl)
    ?? readString(value.objectKey)
    ?? readString(value.objectBlobId)
    ?? '';
  if (!url) {
    return undefined;
  }
  const source: CloudRouterMediaResource['source'] = url.startsWith('data:')
    ? 'data_url'
    : url.startsWith('drive://')
      ? 'drive'
      : /^https?:/iu.test(url)
        ? 'external_url'
        : 'provider_asset';
  const mimeType = readString(value.mimeType) ?? readString(value.contentType);
  const fileName = readString(value.fileName) ?? readString(value.name);
  return {
    ...value,
    kind,
    source,
    url,
    publicUrl: readString(value.publicUrl) ?? url,
    uri: readString(value.uri) ?? url,
    ...(mimeType ? { mimeType } : {}),
    ...(fileName ? { fileName } : {}),
  } as unknown as CloudRouterMediaResource;
}

function normalizeReferenceRole(
  value: unknown,
  kind: PlaygroundReferenceAssetKind,
): PlaygroundReferenceAssetRole {
  const normalized = readString(value)?.toLowerCase().replace(/[-\s]+/gu, '_');
  const roles: readonly PlaygroundReferenceAssetRole[] = [
    'first_frame',
    'last_frame',
    'reference_image',
    'reference_audio',
    'reference_video',
  ];
  if (normalized && roles.includes(normalized as PlaygroundReferenceAssetRole)) {
    return normalized as PlaygroundReferenceAssetRole;
  }
  if (kind === 'video') {
    return 'reference_video';
  }
  if (kind === 'audio') {
    return 'reference_audio';
  }
  return 'reference_image';
}

function readReferenceSize(value: unknown): number | undefined {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : undefined;
}

function readReferenceAssets(value: unknown): PlaygroundReferenceAssetInput[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const assets: PlaygroundReferenceAssetInput[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }
    const mimeType = readString(entry.mimeType);
    const kind = readReferenceKind(entry.kind, mimeType);
    if (!kind) {
      continue;
    }
    const resource = normalizeReferenceResource(entry.resource ?? entry, kind);
    if (!resource) {
      continue;
    }
    const name = readString(entry.name)
      ?? readString(entry.fileName)
      ?? readString(resource.fileName)
      ?? `${kind}-reference`;
    const effectiveMimeType = mimeType ?? readString(resource.mimeType);
    const sizeBytes = readReferenceSize(entry.sizeBytes ?? resource.sizeBytes);
    assets.push({
      kind,
      role: normalizeReferenceRole(entry.role, kind),
      name,
      resource,
      ...(effectiveMimeType ? { mimeType: effectiveMimeType } : {}),
      ...(sizeBytes !== undefined ? { sizeBytes } : {}),
    });
  }
  return assets.length > 0 ? assets : undefined;
}

function referenceLocatorKey(resource: CloudRouterMediaResource): string {
  const url = readMediaResourceUrl(resource);
  if (url) {
    return url;
  }
  const record = resource as unknown as Record<string, unknown>;
  return readString(record.id) ?? readString(record.objectBlobId) ?? '';
}

function readReferenceImagesFromArray(value: unknown): PlaygroundReferenceImageInput[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const images: PlaygroundReferenceImageInput[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }
    const resource = normalizeReferenceResource(entry.resource ?? entry, 'image');
    if (!resource) {
      continue;
    }
    const mimeType = readString(entry.mimeType) ?? readString(resource.mimeType);
    const sizeBytes = readReferenceSize(entry.sizeBytes ?? resource.sizeBytes);
    const name = readString(entry.name)
      ?? readString(entry.fileName)
      ?? readString(resource.fileName)
      ?? 'reference.png';
    images.push({
      name,
      resource,
      ...(mimeType ? { mimeType } : {}),
      ...(sizeBytes !== undefined ? { sizeBytes } : {}),
    });
  }
  return images;
}

function readReferenceImages(
  value: unknown,
  referenceAssets: readonly PlaygroundReferenceAssetInput[] | undefined,
  mediaResourcesValue: unknown,
): PlaygroundReferenceImageInput[] | undefined {
  const explicit = readReferenceImagesFromArray(value);
  if (explicit.length > 0) {
    return explicit;
  }
  const images: PlaygroundReferenceImageInput[] = [];
  for (const asset of referenceAssets ?? []) {
    if (asset.kind !== 'image') {
      continue;
    }
    images.push({
      name: asset.name,
      resource: asset.resource,
      ...(asset.mimeType ? { mimeType: asset.mimeType } : {}),
      ...(asset.sizeBytes !== undefined ? { sizeBytes: asset.sizeBytes } : {}),
    });
  }
  // Older composer snapshots only carried the flat `mediaResources` list.
  if (images.length === 0 && Array.isArray(mediaResourcesValue)) {
    for (const entry of mediaResourcesValue) {
      if (!isRecord(entry)) {
        continue;
      }
      const kind = readReferenceKind(entry.kind, readString(entry.mimeType));
      if (kind !== 'image') {
        continue;
      }
      const resource = normalizeReferenceResource(entry, 'image');
      if (!resource) {
        continue;
      }
      const mimeType = readString(entry.mimeType) ?? readString(resource.mimeType);
      const sizeBytes = readReferenceSize(entry.sizeBytes ?? resource.sizeBytes);
      images.push({
        name: readString(entry.fileName) ?? readString(entry.name) ?? 'reference.png',
        resource,
        ...(mimeType ? { mimeType } : {}),
        ...(sizeBytes !== undefined ? { sizeBytes } : {}),
      });
    }
  }
  const seen = new Set<string>();
  const unique = images.filter((image) => {
    const key = referenceLocatorKey(image.resource);
    if (!key) {
      return true;
    }
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
  return unique.length > 0 ? unique : undefined;
}

function resolveComposerGenerationMode(
  settings: Record<string, unknown>,
  hasReferences: boolean,
): string | undefined {
  const explicit = readString(settings.generationMode);
  if (explicit) {
    return explicit;
  }
  const videoMode = readString(settings.videoMode);
  if (videoMode === 'first_last') {
    return 'start_end_frame';
  }
  if (videoMode === 'smart_multi') {
    return hasReferences ? 'reference_to_video' : 'text_to_video';
  }
  if (videoMode === 'all_around') {
    return hasReferences ? 'reference_to_video' : 'text_to_video';
  }
  return undefined;
}

function resolveComposerReferenceMode(
  settings: Record<string, unknown>,
  hasReferences: boolean,
): PlaygroundReferenceAssetMode | undefined {
  const explicit = readString(settings.referenceMode);
  const modes: readonly PlaygroundReferenceAssetMode[] = [
    'text_to_image',
    'image_to_image',
    'text_to_video',
    'first_frame',
    'first_last_frame',
    'multi_reference',
    'omni_reference',
  ];
  if (explicit && modes.includes(explicit as PlaygroundReferenceAssetMode)) {
    return explicit as PlaygroundReferenceAssetMode;
  }
  const videoMode = readString(settings.videoMode);
  if (videoMode === 'first_last') {
    return 'first_last_frame';
  }
  if (videoMode === 'smart_multi') {
    return hasReferences ? 'multi_reference' : 'text_to_video';
  }
  if (videoMode === 'all_around') {
    return hasReferences ? 'omni_reference' : 'text_to_video';
  }
  return undefined;
}

/**
 * Composer settings → `runPlaygroundGeneration` input.
 *
 * Agent mode carries the orchestration model (`agentLlmModel`) and the media
 * models the agent may call. `selectedModel` is the runtime's model field, so
 * it is the orchestration model; the media model lists ride the invocation's
 * request JSON (the runtime's media tools read them).
 */
export function buildPlaygroundAgentGenerationInput(
  prompt: string,
  settings: Record<string, unknown>,
): GenerationAgentRunCreateInput {
  const agentModel = readString(settings.agentLlmModel);
  const imageModels = Array.isArray(settings.agentImageModels)
    ? settings.agentImageModels.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    : undefined;
  const videoModels = Array.isArray(settings.agentVideoModels)
    ? settings.agentVideoModels.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    : undefined;
  const generationConfig = compactConfig(settings);
  const referenceAssets = readReferenceAssets(settings.referenceAssets);
  const referenceImages = readReferenceImages(
    settings.referenceImages,
    referenceAssets,
    settings.mediaResources,
  );
  const hasReferences = Boolean(referenceAssets?.length || referenceImages?.length);
  const generationMode = resolveComposerGenerationMode(settings, hasReferences);
  const referenceMode = resolveComposerReferenceMode(settings, hasReferences);
  return {
    prompt,
    // Agent submits are planned by the orchestration runtime; a reference
    // upload must not turn the orchestration model into a media model.
    agentMode: true,
    ...(agentModel ? { selectedModel: agentModel } : {}),
    ...(generationMode ? { generationMode } : {}),
    ...(referenceMode ? { referenceMode } : {}),
    ...(generationConfig ? { generationConfig } : {}),
    ...(referenceAssets ? { referenceAssets } : {}),
    ...(referenceImages ? { referenceImages } : {}),
    ...(imageModels?.length || videoModels?.length
      ? { agentImageModels: imageModels, agentVideoModels: videoModels }
      : {}),
  };
}

function appendArtifacts(
  target: Array<{ kind: 'image' | 'video' | 'audio'; url: string; resultId?: string; assetId?: string }>,
  additions: readonly { kind: 'image' | 'video' | 'audio'; url: string; resultId?: string; assetId?: string }[],
): boolean {
  let changed = false;
  for (const addition of additions) {
    if (!addition.url) {
      continue;
    }
    const exists = target.some((item) => item.kind === addition.kind && item.url === addition.url);
    if (!exists) {
      target.push(addition);
      changed = true;
    }
  }
  return changed;
}

/**
 * Artifacts of a completed agent run's history item.
 *
 * A run may produce images and videos in one turn, so read both families and
 * the single `asset` fallback; duplicate URLs are collapsed.
 */
export function artifactsFromPlaygroundHistoryItem(
  item: PlaygroundHistoryItem,
): Array<{ kind: 'image' | 'video' | 'audio'; url: string }> {
  const artifacts: Array<{ kind: 'image' | 'video' | 'audio'; url: string }> = [];
  for (const image of item.images ?? []) {
    const url = readMediaUrl(image);
    if (url) {
      appendArtifacts(artifacts, [{ kind: 'image', url }]);
    }
  }
  for (const video of item.videos ?? []) {
    const url = readMediaUrl(video);
    if (url) {
      appendArtifacts(artifacts, [{ kind: 'video', url }]);
    }
  }
  if (artifacts.length === 0) {
    const url = readMediaUrl(item.asset);
    if (url) {
      appendArtifacts(artifacts, [{ kind: kindFromHistoryType(item.type), url }]);
    }
  }
  return artifacts;
}

function artifactFromRunArtifact(artifact: PlaygroundGenerationArtifact): {
  kind: 'image' | 'video' | 'audio';
  url: string;
  resultId?: string;
  assetId?: string;
} | null {
  const url = readMediaUrl(artifact.asset);
  if (!url) {
    return null;
  }
  return {
    kind: kindFromModality(artifact.modality),
    url,
    ...(artifact.resultId?.trim() ? { resultId: artifact.resultId.trim() } : {}),
    ...(artifact.assetId?.trim() ? { assetId: artifact.assetId.trim() } : {}),
  };
}

/**
 * Creates the host agent-generation runner.
 *
 * The default implementation uses the managed Agents conversation runtime
 * (`agent.chat.default`), whose built-in tool loop actually invokes the media
 * generation tools. A legacy runtime-callback implementation can still be
 * injected for unit tests that exercise the history-item adapter.
 *
 * @param run - optional runtime invocation implementation; injected by tests.
 */
export function createPlaygroundAgentGenerationPort(
  run?: (input: GenerationAgentRunCreateInput) => Promise<GenerationAgentRunCreateResult>,
): PlaygroundAgentGenerationRunner {
  return async (request, onUpdate) => {
    const prompt = request.prompt.trim();
    if (!prompt) {
      throw new Error('Generation agent prompt is required');
    }
    const settings = request.settings ?? {};
    if (!run) {
      return runPlaygroundAgentTurn(
        {
          ...buildPlaygroundAgentGenerationInput(prompt, settings),
          prompt,
          conversationId: request.conversationId,
        },
        onUpdate,
      );
    }
    let streamedText = '';
    const artifacts: Array<{
      kind: 'image' | 'video' | 'audio';
      url: string;
      resultId?: string;
      assetId?: string;
    }> = [];
    const emit = (update: AgentGenerationUpdate): void => onUpdate(update);
    emit({ stage: 'thinking', progress: 0 });
    const result = await run({
      ...buildPlaygroundAgentGenerationInput(prompt, settings),
      onDelta: (delta: string) => {
        if (!delta) {
          return;
        }
        streamedText += delta;
        emit({ stage: 'loading', text: streamedText });
      },
      onArtifact: (artifact: PlaygroundGenerationArtifact) => {
        const mapped = artifactFromRunArtifact(artifact);
        if (mapped && appendArtifacts(artifacts, [mapped])) {
          emit({ stage: 'loading', artifacts: [...artifacts] });
        }
      },
    });
    for (const artifact of artifactsFromPlaygroundHistoryItem(result.item)) {
      appendArtifacts(artifacts, [artifact]);
    }
    const failed = result.status === 'failed' || result.status === 'cancelled';
    const finalArtifacts = artifacts.map((artifact) => ({ ...artifact }));
    const failureText = failed
      ? result.status === 'cancelled'
        ? translatePlaygroundAgentError(
          'playground.agent.errors.cancelled',
          'The generation agent request was cancelled.',
        )
        : translatePlaygroundAgentError(
          'playground.agent.errors.failed',
          'The generation agent could not complete the request.',
        )
      : undefined;
    emit({
      stage: failed ? 'failed' : 'completed',
      progress: failed ? undefined : 100,
      artifacts: finalArtifacts,
      ...(failureText ? { errorText: failureText } : {}),
    });
    return {
      stage: failed ? 'failed' : 'completed',
      artifacts: finalArtifacts,
      ...(result.item.outputText?.trim() || streamedText.trim()
        ? { text: result.item.outputText?.trim() || streamedText.trim() }
        : {}),
      ...(result.item.modelInfo?.trim() ? { modelInfo: result.item.modelInfo.trim() } : {}),
      ...(failureText ? { errorText: failureText } : {}),
    };
  };
}
