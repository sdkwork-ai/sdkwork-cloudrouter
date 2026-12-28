/**
 * Host runtime adapter for the creative "Agent 模式" submit.
 *
 * This is the managed Agents conversation runtime (`agent.chat.default`) with
 * its built-in tool loop: the user's model choice orchestrates the turn, the
 * runtime invokes the generations / media tools, and tool-result media is
 * streamed back as renderable artifacts. The host only maps the composer
 * snapshot onto the turn input and projects streamed updates onto the
 * `AgentGenerationPort` contract.
 *
 * The runtime avoids the legacy playground "agent" path, which sent a single
 * chat completion through the app-runtime gateway without tools and therefore
 * could not actually produce media.
 */
import { agentChatService, agentService } from '@sdkwork/agents-pc-agents/services';
import type {
  AgentGenerationArtifact,
  AgentGenerationMediaKind,
  AgentGenerationResult,
  AgentGenerationUpdate,
} from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';
import {
  creativeAgentSessionSource,
  type CreativeAgentSessionSourceContext,
} from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import {
  readMediaResourceUrl,
  type CloudRouterMediaResource,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

import { resolvePlaygroundAgentsSessionScopeKey } from './playgroundAgentsSessionBridge.ts';
import type {
  GenerationAgentRunCreateInput,
  PlaygroundGenerationConfig,
  PlaygroundReferenceAssetInput,
  PlaygroundReferenceImageInput,
} from './playgroundTypes.ts';

/** Reserved platform-managed conversation agent id (owned by sdkwork-agents). */
export const PLAYGROUND_AGENT_ID = 'agent.chat.default';

const MAX_AGENT_SESSION_CACHE_ENTRIES = 200;
const MAX_INLINE_REFERENCE_URL_CHARS = 2048;

/** Input handed to the managed agent turn. */
export interface PlaygroundAgentTurnInput extends GenerationAgentRunCreateInput {
  /** Creative conversation grouping key used to keep one agent session. */
  conversationId?: string;
}

/** One rich tool event from the managed turn stream. */
export interface PlaygroundAgentToolEvent {
  phase: 'start' | 'delta' | 'stop';
  toolCallId?: string;
  toolName?: string;
  delta?: string;
  result?: string;
  isError?: boolean;
}

/** Side-effect boundary used by the turn adapter (injectable for tests). */
export interface PlaygroundAgentTurnDeps {
  ensureDefaultAgent(model: string): Promise<void>;
  createSession(title: string, source?: CreativeAgentSessionSourceContext): Promise<string>;
  sendMessageStream(args: {
    sessionId: string;
    content: string;
    model?: string;
    onDelta(delta: string): void;
    onToolEvent(event: PlaygroundAgentToolEvent): void;
  }): Promise<{ content: string }>;
}

const agentSessionCache = new Map<string, string>();

function defaultPlaygroundAgentTurnDeps(): PlaygroundAgentTurnDeps {
  return {
    async ensureDefaultAgent(model: string): Promise<void> {
      const existing = await agentService.getAgent(PLAYGROUND_AGENT_ID);
      if (existing) {
        return;
      }
      try {
        await agentService.createAgent({
          id: PLAYGROUND_AGENT_ID,
          name: 'SDKWork Agents',
          description: 'SDKWork Agents PC built-in conversational assistant.',
          type: 'normal',
          model,
          welcomeMessage: 'How can I help?',
          // The reserved built-in id is unique per tenant and shared by every
          // member, so the record must be tenant-visible rather than private.
          visibility: 'tenant',
        });
      } catch (error) {
        // Another member of the tenant may have provisioned the shared agent
        // between the read and the create. Reuse the winner; surface any
        // failure that does not leave a readable record.
        const provisioned = await agentService.getAgent(PLAYGROUND_AGENT_ID)
          .catch(() => null);
        if (!provisioned) {
          throw error;
        }
      }
    },
    async createSession(
      title: string,
      source?: CreativeAgentSessionSourceContext,
    ): Promise<string> {
      const created = await agentChatService.createSessionSummary(PLAYGROUND_AGENT_ID, title, source);
      return created.id;
    },
    async sendMessageStream({ sessionId, content, model, onDelta, onToolEvent }) {
      const message = await agentChatService.sendMessageStream(
        PLAYGROUND_AGENT_ID,
        sessionId,
        content,
        model,
        undefined,
        onDelta,
        undefined,
        undefined,
        onToolEvent,
      );
      return { content: message.content };
    },
  };
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function readRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value
      .map((entry) => readString(entry))
      .filter((entry): entry is string => Boolean(entry))
    : [];
}

function formatGenerationConfig(config: PlaygroundGenerationConfig): string {
  const entries = Object.entries(config)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}=${Array.isArray(value) ? value.join('/') : String(value)}`);
  return entries.join(', ');
}

function referenceUrl(resource: CloudRouterMediaResource): string {
  const url = readMediaResourceUrl(resource);
  if (!url) {
    return '';
  }
  if (url.length <= MAX_INLINE_REFERENCE_URL_CHARS) {
    return url;
  }
  if (url.startsWith('data:')) {
    return '[inline data URL omitted because it exceeds the prompt budget]';
  }
  return url;
}

function formatReferenceLine(
  kind: string,
  role: string | undefined,
  name: string | undefined,
  resource: CloudRouterMediaResource,
): string | undefined {
  const url = referenceUrl(resource);
  if (!url) {
    return undefined;
  }
  const labels = [role, kind].filter((value): value is string => Boolean(value?.trim()));
  const label = labels.join('/');
  const named = name?.trim() ? ` "${name.trim()}"` : '';
  return `- Reference ${label || 'asset'}${named}: ${url}`;
}

/**
 * Builds the text content sent to the managed agent turn.
 *
 * The composer snapshot (model allow-lists, render knobs, and attached
 * references) is not part of the turn wire contract, so the host appends it
 * as a compact context block after the verbatim user prompt. The model uses
 * these directives when calling the media tools.
 */
export function buildPlaygroundAgentTurnContent(
  input: Pick<
    GenerationAgentRunCreateInput,
    | 'prompt'
    | 'agentImageModels'
    | 'agentVideoModels'
    | 'generationConfig'
    | 'generationMode'
    | 'referenceMode'
    | 'referenceAssets'
    | 'referenceImages'
  >,
): string {
  const prompt = input.prompt.trim();
  const lines: string[] = [];
  const imageModels = readStringArray(input.agentImageModels);
  const videoModels = readStringArray(input.agentVideoModels);
  if (imageModels.length > 0) {
    lines.push(`- Preferred image generation models: ${imageModels.join(', ')}`);
  }
  if (videoModels.length > 0) {
    lines.push(`- Preferred video generation models: ${videoModels.join(', ')}`);
  }
  if (input.generationConfig) {
    const formatted = formatGenerationConfig(input.generationConfig);
    if (formatted) {
      lines.push(`- Generation parameters: ${formatted}`);
    }
  }
  if (input.generationMode) {
    lines.push(`- Requested generation mode: ${input.generationMode}`);
  }
  if (input.referenceMode) {
    lines.push(`- Requested reference mode: ${input.referenceMode}`);
  }

  const seenReferenceUrls = new Set<string>();
  const appendReference = (
    kind: string,
    role: string | undefined,
    name: string | undefined,
    resource: CloudRouterMediaResource,
  ): void => {
    const url = referenceUrl(resource);
    if (!url || seenReferenceUrls.has(url)) {
      return;
    }
    seenReferenceUrls.add(url);
    const line = formatReferenceLine(kind, role, name, resource);
    if (line) {
      lines.push(line);
    }
  };
  for (const asset of input.referenceAssets ?? []) {
    appendReference(asset.kind, asset.role, asset.name, asset.resource);
  }
  for (const image of input.referenceImages ?? []) {
    appendReference('image', 'reference_image', image.name, image.resource);
  }

  if (lines.length === 0) {
    return prompt;
  }
  return `${prompt}\n\n[Playground composition context]\n${lines.join('\n')}`;
}

function normalizeMediaKind(
  raw: unknown,
  fallback: AgentGenerationMediaKind | undefined,
): AgentGenerationMediaKind | undefined {
  const value = readString(raw)?.toLowerCase() ?? '';
  if (value === 'image' || value === 'video' || value === 'audio') {
    return value;
  }
  if (/(audio|voice|speech|music|sound|sfx)/u.test(value)) {
    return 'audio';
  }
  return fallback;
}

function kindFromToolName(toolName: string | undefined): AgentGenerationMediaKind | undefined {
  const normalized = (toolName ?? '').toLowerCase();
  if (!normalized) {
    return undefined;
  }
  if (normalized.includes('image')) {
    return 'image';
  }
  if (normalized.includes('video')) {
    return 'video';
  }
  if (/(audio|speech|voice|music|sound|sfx)/u.test(normalized)) {
    return 'audio';
  }
  return undefined;
}

function readArtifactUrl(record: Record<string, unknown>): string | undefined {
  const snapshot = readRecord(record.resourceSnapshot);
  return readString(record.url)
    ?? (snapshot ? readString(snapshot.url) : undefined)
    ?? readString(record.uri);
}

function readArtifactIdentity(
  record: Record<string, unknown>,
  key: 'resultId' | 'assetId' | 'generationId',
): string | undefined {
  // Generations results expose the result identity under `id`/`resultId`, the
  // owning record under `generationId`/`generation_id`, and the saved-catalog
  // identity under `assetId`/`savedAssetId`.
  const keys = key === 'resultId'
    ? ['resultId', 'id']
    : key === 'generationId'
      ? ['generationId', 'generation_id']
      : ['assetId', 'savedAssetId'];
  for (const candidate of keys) {
    const value = record[candidate];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return undefined;
}

function appendAgentArtifact(
  target: AgentGenerationArtifact[],
  candidate: AgentGenerationArtifact | undefined,
): boolean {
  if (!candidate?.url) {
    return false;
  }
  if (target.some((item) => item.kind === candidate.kind && item.url === candidate.url)) {
    return false;
  }
  target.push(candidate);
  return true;
}

/**
 * Extracts renderable media from one media-tool result payload.
 *
 * Supports both tool families exposed by the managed turn loop:
 * - generations MCP / sound-effect: `{generation, results: [{resourceSnapshot: {url}}], mediaUrls}`
 * - built-in media tools (`image.*`, `video.*`, `audio.*`, `music.*`):
 *   - `{images: [{kind, url}]}` / `{videos: [...]}` / `{tracks: [...]}` / `{items: [...]}`
 *   - single-resource outputs (`MediaResource` or a task retrieve): `{kind, url}`
 *     or `{taskId, status, url, kind}`
 */
export function extractAgentToolMedia(
  toolName: string | undefined,
  result: unknown,
): AgentGenerationArtifact[] {
  const fallbackKind = kindFromToolName(toolName);
  if (!fallbackKind) {
    return [];
  }
  let payload = result;
  if (typeof result === 'string') {
    try {
      payload = JSON.parse(result);
    } catch {
      return [];
    }
  }
  const root = readRecord(payload);
  if (!root) {
    return [];
  }
  const generation = readRecord(root.generation);
  const generationId = readArtifactIdentity(root, 'generationId')
    ?? readArtifactIdentity(generation ?? {}, 'generationId')
    ?? readArtifactIdentity(generation ?? {}, 'resultId');
  const generationKind = normalizeMediaKind(
    generation?.modality ?? generation?.outputModality ?? generation?.type,
    fallbackKind,
  );
  const artifacts: AgentGenerationArtifact[] = [];

  const appendCollection = (
    entries: unknown[],
    entryFallbackKind: AgentGenerationMediaKind,
    kindFallback: AgentGenerationMediaKind,
    useResultType: boolean,
    allowGenericIdAsResultId: boolean,
  ): void => {
    for (const entry of entries) {
      const record = readRecord(entry);
      if (!record) {
        continue;
      }
      const snapshot = readRecord(record.resourceSnapshot);
      const url = readArtifactUrl(record);
      const kind = normalizeMediaKind(
        useResultType
          ? (record.resultType ?? record.kind ?? snapshot?.kind ?? snapshot?.mimeType)
          : (record.kind ?? record.resultType ?? snapshot?.kind ?? snapshot?.mimeType),
        kindFallback,
      );
      const resultGenerationId = readArtifactIdentity(record, 'generationId') ?? generationId;
      const resultId = allowGenericIdAsResultId
        ? readArtifactIdentity(record, 'resultId')
        : readString(record.resultId);
      appendAgentArtifact(artifacts, {
        kind: kind ?? entryFallbackKind,
        url: url ?? '',
        ...(resultGenerationId ? { generationId: resultGenerationId } : {}),
        ...(resultId ? { resultId } : {}),
        ...(readArtifactIdentity(record, 'assetId')
          ? { assetId: readArtifactIdentity(record, 'assetId') }
          : {}),
      });
    }
  };

  if (Array.isArray(root.results)) {
    appendCollection(root.results, fallbackKind, generationKind ?? fallbackKind, true, true);
  }
  if (Array.isArray(root.items)) {
    appendCollection(root.items, fallbackKind, fallbackKind, false, false);
  }
  if (Array.isArray(root.images)) {
    appendCollection(root.images, 'image', 'image', false, false);
  }
  if (Array.isArray(root.videos)) {
    appendCollection(root.videos, 'video', 'video', false, false);
  }
  if (Array.isArray(root.tracks)) {
    appendCollection(root.tracks, 'audio', 'audio', false, false);
  }

  if (artifacts.length === 0) {
    const directUrl = readString(root.url)
      ?? readString(root.contentUrl)
      ?? readString(root.uri);
    if (directUrl) {
      appendAgentArtifact(artifacts, {
        kind: normalizeMediaKind(root.kind, generationKind ?? fallbackKind) ?? fallbackKind,
        url: directUrl,
        ...(generationId ? { generationId } : {}),
      });
    }
  }

  if (artifacts.length === 0 && Array.isArray(root.mediaUrls)) {
    for (const entry of root.mediaUrls) {
      const url = readString(entry);
      appendAgentArtifact(artifacts, url ? {
        kind: generationKind ?? fallbackKind,
        url,
        ...(generationId ? { generationId } : {}),
      } : undefined);
    }
  }

  return artifacts;
}

function readErrorStatus(error: unknown): number | undefined {
  const record = readRecord(error);
  if (!record) {
    return undefined;
  }
  for (const key of ['status', 'statusCode', 'httpStatus']) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && /^\d+$/u.test(value.trim())) {
      return Number(value.trim());
    }
  }
  for (const nestedKey of ['problem', 'response', 'body']) {
    const nested = readRecord(record[nestedKey]);
    const status = nested ? readErrorStatus(nested) : undefined;
    if (status !== undefined) {
      return status;
    }
  }
  return undefined;
}

function readErrorCode(error: unknown): string | undefined {
  const record = readRecord(error);
  if (!record) {
    return undefined;
  }
  const code = record.code;
  if (typeof code === 'number' && Number.isFinite(code)) {
    return String(code);
  }
  if (typeof code === 'string' && code.trim()) {
    return code.trim();
  }
  for (const nestedKey of ['problem', 'response', 'body']) {
    const nested = readRecord(record[nestedKey]);
    const nestedCode = nested ? readErrorCode(nested) : undefined;
    if (nestedCode) {
      return nestedCode;
    }
  }
  return undefined;
}

function isMissingSessionError(error: unknown): boolean {
  return readErrorStatus(error) === 404 || readErrorCode(error) === '40401';
}

function sessionCacheKey(conversationId: string): string {
  return `${resolvePlaygroundAgentsSessionScopeKey()}\u0000${conversationId}`;
}

function rememberAgentSession(key: string, sessionId: string): void {
  if (agentSessionCache.has(key)) {
    agentSessionCache.delete(key);
  }
  agentSessionCache.set(key, sessionId);
  while (agentSessionCache.size > MAX_AGENT_SESSION_CACHE_ENTRIES) {
    const oldest = agentSessionCache.keys().next().value as string | undefined;
    if (oldest === undefined) {
      break;
    }
    agentSessionCache.delete(oldest);
  }
}

/** Test seam: clears the in-memory conversation → agent session map. */
export function resetPlaygroundAgentTurnSessionsForTests(): void {
  agentSessionCache.clear();
}

function sessionTitleFromPrompt(prompt: string): string {
  const compact = prompt.replace(/\s+/gu, ' ').trim();
  return compact.length > 60 ? `${compact.slice(0, 57)}...` : compact || 'Playground agent';
}

function appendStreamArtifacts(
  target: AgentGenerationArtifact[],
  additions: readonly AgentGenerationArtifact[],
): boolean {
  let changed = false;
  for (const addition of additions) {
    changed = appendAgentArtifact(target, addition) || changed;
  }
  return changed;
}

function mergeFinalArtifacts(
  streamed: readonly AgentGenerationArtifact[],
): AgentGenerationArtifact[] {
  const merged: AgentGenerationArtifact[] = [];
  for (const artifact of streamed) {
    appendAgentArtifact(merged, { ...artifact });
  }
  return merged;
}

/**
 * Runs one agent-mode submit through the managed Agents runtime.
 */
export async function runPlaygroundAgentTurn(
  input: PlaygroundAgentTurnInput,
  onUpdate: (update: AgentGenerationUpdate) => void,
  deps: PlaygroundAgentTurnDeps = defaultPlaygroundAgentTurnDeps(),
): Promise<AgentGenerationResult> {
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new Error('Generation agent prompt is required');
  }
  const model = readString(input.selectedModel);
  const conversationId = readString(input.conversationId);
  const content = buildPlaygroundAgentTurnContent({ ...input, prompt });

  const baseUpdate: AgentGenerationUpdate = {
    ...(model ? { modelInfo: model } : {}),
  };
  onUpdate({ ...baseUpdate, stage: 'thinking', progress: 0 });

  await deps.ensureDefaultAgent(model ?? '');

  const title = sessionTitleFromPrompt(prompt);
  let cacheKey: string | undefined;
  let sessionId: string | undefined;
  let reusedSession = false;
  if (conversationId) {
    cacheKey = sessionCacheKey(conversationId);
    sessionId = agentSessionCache.get(cacheKey);
    reusedSession = Boolean(sessionId);
  }
  if (!sessionId) {
    sessionId = await deps.createSession(title, creativeAgentSessionSource(conversationId));
    if (cacheKey) {
      rememberAgentSession(cacheKey, sessionId);
    }
  }

  let streamedText = '';
  const streamedArtifacts: AgentGenerationArtifact[] = [];
  const toolNamesByCallId = new Map<string, string>();

  const runAttempt = async (attemptSessionId: string): Promise<{ content: string }> => {
    streamedText = '';
    streamedArtifacts.length = 0;
    toolNamesByCallId.clear();
    return deps.sendMessageStream({
      sessionId: attemptSessionId,
      content,
      ...(model ? { model } : {}),
      onDelta: (delta: string) => {
        if (!delta) {
          return;
        }
        streamedText += delta;
        onUpdate({
          ...baseUpdate,
          stage: 'loading',
          text: streamedText,
          ...(streamedArtifacts.length > 0 ? { artifacts: [...streamedArtifacts] } : {}),
        });
      },
      onToolEvent: (event: PlaygroundAgentToolEvent) => {
        const callId = event.toolCallId?.trim();
        const explicitName = event.toolName?.trim();
        if (callId && explicitName) {
          toolNamesByCallId.set(callId, explicitName);
        }
        if (event.phase === 'start') {
          onUpdate({
            ...baseUpdate,
            stage: 'loading',
            ...(streamedText ? { text: streamedText } : {}),
            ...(streamedArtifacts.length > 0 ? { artifacts: [...streamedArtifacts] } : {}),
          });
          return;
        }
        if (event.phase !== 'stop' || event.isError || !event.result) {
          return;
        }
        const toolName = explicitName ?? (callId ? toolNamesByCallId.get(callId) : undefined);
        const additions = extractAgentToolMedia(toolName, event.result);
        if (!appendStreamArtifacts(streamedArtifacts, additions)) {
          return;
        }
        onUpdate({
          ...baseUpdate,
          stage: 'loading',
          ...(streamedText ? { text: streamedText } : {}),
          artifacts: [...streamedArtifacts],
        });
      },
    });
  };

  let message: { content: string };
  try {
    message = await runAttempt(sessionId);
  } catch (error) {
    if (!reusedSession || !cacheKey || !isMissingSessionError(error)) {
      throw error;
    }
    // A cached session can disappear (deleted, archived, or session storage
    // reset on the server). The failed turn never started, so create a fresh
    // session once and replay the submit.
    agentSessionCache.delete(cacheKey);
    reusedSession = false;
    sessionId = await deps.createSession(title, creativeAgentSessionSource(conversationId));
    rememberAgentSession(cacheKey, sessionId);
    message = await runAttempt(sessionId);
  }

  const finalArtifacts = mergeFinalArtifacts(streamedArtifacts);
  const finalText = readString(message.content) ?? readString(streamedText);
  const result: AgentGenerationResult = {
    ...baseUpdate,
    stage: 'completed',
    progress: 100,
    artifacts: finalArtifacts,
    ...(finalText ? { text: finalText } : {}),
  };
  onUpdate(result);
  return result;
}
