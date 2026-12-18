/**
 * Cloud Router host implementation of the Agents creative "Agent 模式" port.
 *
 * The Agents workbench owns the creative page; the host owns the agent
 * runtime. `createPlaygroundAgentGenerationPort` adapts the existing
 * `runPlaygroundGeneration` runtime invocation (the same one the legacy
 * playground agent surface used) to the `agentGeneration` runner both sides
 * agree on, including progress/artifact streaming and the composer snapshot.
 *
 * The mapping helpers are exported for unit tests: they are the contract
 * between the composer settings and the runtime invocation.
 */
import type { AgentsPlaygroundRuntime } from '@sdkwork/agents-pc-playground';

import { runPlaygroundGeneration } from './playgroundGenerationService.ts';
import type {
  GenerationAgentRunCreateInput,
  GenerationAgentRunCreateResult,
  PlaygroundGenerationArtifact,
  PlaygroundGenerationConfig,
  PlaygroundHistoryItem,
  PlaygroundReferenceAssetInput,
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
  // audio / voiceId). Map them onto the runtime invocation's serialized asset
  // config so the agent's media tools receive the same knobs the user chose.
  const config = Object.fromEntries(
    Object.entries({
      aspectRatio: readString(settings.ratio) === '智能' ? undefined : readString(settings.ratio),
      resolution: readString(settings.resolution),
      durationSeconds: readNumber(settings.duration),
      imageCount: readNumber(settings.count),
      loop: readBoolean(settings.loop),
      syncAudioVideo: readBoolean(settings.audio),
      voice: readString(settings.voiceId),
    }).filter(([, value]) => value !== undefined),
  );
  return Object.keys(config).length > 0 ? config as unknown as PlaygroundGenerationConfig : undefined;
}

function readReferenceAssets(value: unknown): PlaygroundReferenceAssetInput[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const assets = value
    .filter(isRecord)
    .filter((asset) => Boolean(readString(asset.kind) && isRecord(asset.resource)));
  return assets.length > 0 ? assets as unknown as PlaygroundReferenceAssetInput[] : undefined;
}

function readReferenceImages(value: unknown): PlaygroundReferenceImageInput[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const images = value
    .filter(isRecord)
    .filter((image) => isRecord(image.resource));
  return images.length > 0 ? images as unknown as PlaygroundReferenceImageInput[] : undefined;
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
  const referenceImages = readReferenceImages(settings.referenceImages);
  return {
    prompt,
    ...(agentModel ? { selectedModel: agentModel } : {}),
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
 * @param run - runtime invocation implementation; injectable for unit tests.
 */
export function createPlaygroundAgentGenerationPort(
  run: (input: GenerationAgentRunCreateInput) => Promise<GenerationAgentRunCreateResult> =
    runPlaygroundGeneration,
): PlaygroundAgentGenerationRunner {
  return async (request, onUpdate) => {
    const prompt = request.prompt.trim();
    if (!prompt) {
      throw new Error('Generation agent prompt is required');
    }
    const settings = request.settings ?? {};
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
    emit({
      stage: failed ? 'failed' : 'completed',
      progress: failed ? undefined : 100,
      artifacts: finalArtifacts,
      ...(failed
        ? {
          errorText: result.status === 'cancelled'
            ? 'Agent generation was cancelled.'
            : 'Agent generation failed.',
        }
        : {}),
    });
    return {
      stage: failed ? 'failed' : 'completed',
      artifacts: finalArtifacts,
      ...(result.item.outputText?.trim() || streamedText.trim()
        ? { text: result.item.outputText?.trim() || streamedText.trim() }
        : {}),
      ...(result.item.modelInfo?.trim() ? { modelInfo: result.item.modelInfo.trim() } : {}),
      ...(failed
        ? {
          errorText: result.status === 'cancelled'
            ? 'Agent generation was cancelled.'
            : 'Agent generation failed.',
        }
        : {}),
    };
  };
}
