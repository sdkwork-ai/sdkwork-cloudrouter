/**
 * Cloud Router host port for the Agents creative "Agent 模式".
 *
 * The host runner adapts the composer snapshot to the runtime invocation and
 * maps the runtime's stream (text deltas / media artifacts) plus the final
 * history item back onto the Agents turn contract. The runtime invocation
 * itself is injected here, so these are pure local unit tests.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  artifactsFromPlaygroundHistoryItem,
  buildPlaygroundAgentGenerationInput,
  createPlaygroundAgentGenerationPort,
} from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundAgentGenerationPort.ts';
import type {
  GenerationAgentRunCreateInput,
  GenerationAgentRunCreateResult,
  PlaygroundHistoryItem,
} from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundTypes.ts';

function historyItem(overrides: Partial<PlaygroundHistoryItem> = {}): PlaygroundHistoryItem {
  return {
    id: 'run-1',
    date: '2026-12-18',
    prompt: 'make media',
    type: 'images',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:01.000Z',
    ...overrides,
  } as PlaygroundHistoryItem;
}

function runResult(
  overrides: Partial<GenerationAgentRunCreateResult> = {},
): GenerationAgentRunCreateResult {
  return {
    agent: { id: '101', name: 'Playground Generation Agent', versionId: '201' },
    item: historyItem(),
    meteringEvents: [],
    run: { id: 'run-1', requestId: 'run-1', source: 'generation-agent', status: 'succeeded' },
    steps: [],
    status: 'completed',
    usage: {
      cachedTokens: 0,
      completionTokens: 0,
      events: [],
      imageCount: 0,
      promptTokens: 0,
      totalTokens: 0,
      videoSeconds: '0',
    },
    ...overrides,
  } as GenerationAgentRunCreateResult;
}

test('the composer snapshot maps onto the runtime invocation input', () => {
  const input = buildPlaygroundAgentGenerationInput('make a poster', {
    agentLlmModel: 'gpt-4o',
    agentImageModels: ['gemini-3-pro-image', '', 7],
    agentVideoModels: ['viduq3-pro'],
    ratio: '16:9',
    resolution: '1080p',
    duration: 8,
    count: 2,
    loop: true,
    audio: true,
    voiceId: 'voice-1',
    referenceAssets: [
      {
        kind: 'image',
        role: 'reference_image',
        name: 'storyboard.png',
        mimeType: 'image/png',
        resource: { kind: 'image', source: 'uploaded', url: 'https://cdn.example/storyboard.png' },
      },
    ],
  });

  // The orchestration model is the runtime's model field; media models ride
  // beside it in the invocation request JSON.
  assert.equal(input.selectedModel, 'gpt-4o');
  assert.deepEqual(input.agentImageModels, ['gemini-3-pro-image']);
  assert.deepEqual(input.agentVideoModels, ['viduq3-pro']);
  assert.deepEqual(input.generationConfig, {
    aspectRatio: '16:9',
    resolution: '1080p',
    durationSeconds: 8,
    imageCount: 2,
    loop: true,
    syncAudioVideo: true,
    voice: 'voice-1',
  });
  assert.equal(input.referenceAssets?.length, 1);
  // Agent mode is not a media modality; it must not pin a target type that
  // would force the runtime into one media surface.
  assert.equal(input.targetType, undefined);
});

test('the smart aspect ratio sentinel is not forwarded as a wire aspect ratio', () => {
  const input = buildPlaygroundAgentGenerationInput('poster', {
    agentLlmModel: 'gpt-4o',
    ratio: '智能',
  });
  assert.equal(input.generationConfig, undefined);
});

test('the host runner streams text and artifacts and maps the final history item', async () => {
  const updates: Array<Record<string, unknown>> = [];
  const submitted: GenerationAgentRunCreateInput[] = [];
  const runner = createPlaygroundAgentGenerationPort(async (input) => {
    submitted.push(input);
    input.onDelta?.('Hel');
    input.onDelta?.('lo');
    input.onArtifact?.({
      modality: 'image',
      asset: { kind: 'image', source: 'generated', url: 'https://cdn.example/a.png' },
      resultId: 'r1',
    } as never);
    return runResult({
      item: historyItem({
        type: 'images',
        images: [
          { kind: 'image', source: 'generated', url: 'https://cdn.example/a.png' },
          { kind: 'image', source: 'generated', url: 'https://cdn.example/b.png' },
        ],
        videos: [{ kind: 'video', source: 'generated', url: 'https://cdn.example/c.mp4' }],
        outputText: 'final text',
        modelInfo: 'gpt-4o',
      }),
    });
  });

  const result = await runner(
    { prompt: '  make a poster and a teaser  ', settings: { agentLlmModel: 'gpt-4o' } },
    (update) => updates.push(update as unknown as Record<string, unknown>),
  );

  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].prompt, 'make a poster and a teaser');
  assert.equal(submitted[0].selectedModel, 'gpt-4o');
  assert.equal(typeof submitted[0].onDelta, 'function');
  assert.equal(typeof submitted[0].onArtifact, 'function');
  // First update announces the thinking stage; text deltas stream through.
  assert.equal(updates[0].stage, 'thinking');
  assert.ok(
    updates.some((update) => update.stage === 'loading' && update.text === 'Hello'),
    'text deltas stream to the turn',
  );
  assert.ok(
    updates.some(
      (update) => update.stage === 'loading'
        && Array.isArray(update.artifacts)
        && (update.artifacts as unknown[]).length === 1,
    ),
    'streamed artifacts reach the turn while the run is still loading',
  );

  // The streamed artifact + the history item's artifacts are merged and
  // deduplicated; mixed media kinds are kept in order.
  assert.deepEqual(
    result.artifacts.map((artifact) => `${artifact.kind}:${artifact.url}`),
    [
      'image:https://cdn.example/a.png',
      'image:https://cdn.example/b.png',
      'video:https://cdn.example/c.mp4',
    ],
  );
  assert.equal(result.artifacts[0].resultId, 'r1');
  assert.equal(result.text, 'final text');
  assert.equal(result.modelInfo, 'gpt-4o');
  assert.equal(result.stage, 'completed');
  const finalUpdate = updates[updates.length - 1];
  assert.equal(finalUpdate.stage, 'completed');
  assert.equal(finalUpdate.progress, 100);
  assert.equal(Array.isArray(finalUpdate.artifacts), true);
});

test('a failed runtime run becomes a failed turn with an error message', async () => {
  const runner = createPlaygroundAgentGenerationPort(async () =>
    runResult({ status: 'failed', item: historyItem() }),
  );
  const result = await runner(
    { prompt: 'fail', settings: { agentLlmModel: 'gpt-4o' } },
    () => undefined,
  );
  assert.equal(result.stage, 'failed');
  assert.ok(result.errorText && result.errorText.length > 0);
  assert.deepEqual(result.artifacts, []);
});

test('a cancelled runtime run is reported as failed (the turn has no cancelled state)', async () => {
  const runner = createPlaygroundAgentGenerationPort(async () =>
    runResult({ status: 'cancelled', item: historyItem() }),
  );
  const result = await runner({ prompt: 'cancel', settings: {} }, () => undefined);
  assert.equal(result.stage, 'failed');
  assert.ok(result.errorText && result.errorText.length > 0);
});

test('an empty prompt is rejected before the runtime is invoked', async () => {
  let invoked = false;
  const runner = createPlaygroundAgentGenerationPort(async () => {
    invoked = true;
    return runResult();
  });
  await assert.rejects(
    () => runner({ prompt: '   ', settings: {} }, () => undefined),
    /prompt is required/u,
  );
  assert.equal(invoked, false);
});

test('history items map images, videos and the single asset fallback', () => {
  const mixed = artifactsFromPlaygroundHistoryItem(
    historyItem({
      type: 'images',
      images: [{ kind: 'image', source: 'generated', url: 'https://cdn.example/a.png' }],
      videos: [{ kind: 'video', source: 'generated', url: 'https://cdn.example/b.mp4' }],
    }),
  );
  assert.deepEqual(
    mixed.map((artifact) => `${artifact.kind}:${artifact.url}`),
    ['image:https://cdn.example/a.png', 'video:https://cdn.example/b.mp4'],
  );

  const music = artifactsFromPlaygroundHistoryItem(
    historyItem({
      type: 'music',
      asset: { kind: 'audio', source: 'generated', url: 'https://cdn.example/song.mp3' },
    }),
  );
  assert.deepEqual(music, [{ kind: 'audio', url: 'https://cdn.example/song.mp3' }]);
});
