/**
 * Regression coverage for the managed Agents runtime adapter used by the
 * creative "Agent 模式" submit.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import {
  buildPlaygroundAgentTurnContent,
  extractAgentToolMedia,
  resetPlaygroundAgentTurnSessionsForTests,
  runPlaygroundAgentTurn,
  type PlaygroundAgentToolEvent,
  type PlaygroundAgentTurnDeps,
} from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundAgentTurnRuntime.ts';
import type { AgentGenerationUpdate } from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';

beforeEach(() => {
  resetPlaygroundAgentTurnSessionsForTests();
});

function createHarness(options: {
  send?: (args: Parameters<PlaygroundAgentTurnDeps['sendMessageStream']>[0]) => Promise<{ content: string }>;
} = {}) {
  const ensuredModels: string[] = [];
  const createdTitles: string[] = [];
  const sendCalls: Array<{ sessionId: string; content: string; model?: string }> = [];
  let nextSession = 0;
  const deps: PlaygroundAgentTurnDeps = {
    async ensureDefaultAgent(model: string) {
      ensuredModels.push(model);
    },
    async createSession(title: string) {
      createdTitles.push(title);
      nextSession += 1;
      return `session.${nextSession}`;
    },
    async sendMessageStream(args) {
      sendCalls.push({
        sessionId: args.sessionId,
        content: args.content,
        ...(args.model ? { model: args.model } : {}),
      });
      if (options.send) {
        return options.send(args);
      }
      args.onDelta('done');
      return { content: 'done' };
    },
  };
  return { deps, ensuredModels, createdTitles, sendCalls };
}

test('turn content carries prompt, model preferences, render knobs and references', () => {
  const content = buildPlaygroundAgentTurnContent({
    prompt: 'make a launch poster',
    agentImageModels: ['gemini-3-pro-image'],
    agentVideoModels: ['viduq3-pro'],
    generationConfig: { aspectRatio: '16:9', durationSeconds: 8, imageCount: 2 },
    generationMode: 'start_end_frame',
    referenceMode: 'first_last_frame',
    referenceAssets: [
      {
        kind: 'image',
        role: 'first_frame',
        name: 'first.png',
        resource: { kind: 'image', source: 'external_url', url: 'https://cdn.example/first.png' },
      },
    ],
    referenceImages: [
      {
        name: 'first.png',
        resource: { kind: 'image', source: 'external_url', url: 'https://cdn.example/first.png' },
      },
      {
        name: 'second.png',
        resource: { kind: 'image', source: 'external_url', url: 'https://cdn.example/second.png' },
      },
    ],
  });

  assert.match(content, /^make a launch poster/u);
  assert.match(content, /Preferred image generation models: gemini-3-pro-image/u);
  assert.match(content, /Preferred video generation models: viduq3-pro/u);
  assert.match(content, /aspectRatio=16:9/u);
  assert.match(content, /durationSeconds=8/u);
  assert.match(content, /first_frame\/image "first\.png": https:\/\/cdn\.example\/first\.png/u);
  assert.match(content, /reference_image\/image "second\.png": https:\/\/cdn\.example\/second\.png/u);
  // The same reference coming from both lists is emitted once (with the
  // richer asset role retained instead of emitting a second generic line).
  assert.equal(content.match(/^- Reference first_frame\/image "first\.png":/gmu)?.length, 1);
  assert.equal(content.match(/reference_image\/image "first\.png"/u), null);
  assert.equal(content.match(/^- Reference /gmu)?.length, 2);
});

test('turn content stays verbatim when the composer has no extra settings', () => {
  assert.equal(
    buildPlaygroundAgentTurnContent({ prompt: '  hello  ' }),
    'hello',
  );
});

test('extracts generations-MCP result media and dedupes the response', () => {
  const media = extractAgentToolMedia(
    'mcp__generations__image.create',
    JSON.stringify({
      generation: { id: 'gen-1', modality: 'image' },
      results: [
        {
          id: 'result-1',
          resultType: 'image',
          assetId: 'asset-1',
          resourceSnapshot: { url: 'https://cdn.example/a.png' },
        },
        {
          resultId: 'result-2',
          resultType: 'image',
          resourceSnapshot: { url: 'https://cdn.example/a.png' },
        },
      ],
      mediaUrls: ['https://cdn.example/a.png', 'https://cdn.example/b.png'],
    }),
  );
  assert.deepEqual(media, [
    {
      kind: 'image',
      url: 'https://cdn.example/a.png',
      generationId: 'gen-1',
      resultId: 'result-1',
      assetId: 'asset-1',
    },
  ]);
});

test('extracts media-family tool results and ignores non-media tools or failures', () => {
  const items = extractAgentToolMedia(
    'sound-effect.generate',
    JSON.stringify({
      taskId: 'task-1',
      status: 'succeeded',
      items: [{ kind: 'audio', url: 'https://cdn.example/boom.mp3' }],
    }),
  );
  assert.deepEqual(items, [{ kind: 'audio', url: 'https://cdn.example/boom.mp3' }]);
  assert.deepEqual(extractAgentToolMedia('mcp__intelligence__model.list', '{"items":[]}'), []);
  assert.deepEqual(extractAgentToolMedia('mcp__generations__image.create', '{bad json'), []);
});

test('extracts built-in media-tool collection and single-resource payloads', () => {
  assert.deepEqual(
    extractAgentToolMedia(
      'image.generations.create',
      JSON.stringify({
        images: [
          { kind: 'image', source: 'provider_asset', url: 'https://cdn.example/img.png' },
        ],
      }),
    ),
    [{ kind: 'image', url: 'https://cdn.example/img.png' }],
  );
  assert.deepEqual(
    extractAgentToolMedia(
      'video.generations.list',
      JSON.stringify({
        videos: [
          { id: 'v1', status: 'completed', url: 'https://cdn.example/v1.mp4' },
          { id: 'v2', status: 'processing', url: '' },
        ],
      }),
    ),
    [{ kind: 'video', url: 'https://cdn.example/v1.mp4' }],
  );
  assert.deepEqual(
    extractAgentToolMedia(
      'video.retrieve',
      JSON.stringify({
        taskId: 'v1',
        status: 'completed',
        kind: 'video',
        url: 'https://cdn.example/v1.mp4',
      }),
    ),
    [{ kind: 'video', url: 'https://cdn.example/v1.mp4' }],
  );
  assert.deepEqual(
    extractAgentToolMedia(
      'music.generations.list',
      JSON.stringify({
        taskId: 'm1',
        status: 'completed',
        tracks: [
          { kind: 'music', source: 'provider_asset', url: 'https://cdn.example/song.mp3' },
        ],
      }),
    ),
    [{ kind: 'audio', url: 'https://cdn.example/song.mp3' }],
  );
  assert.deepEqual(
    extractAgentToolMedia(
      'audio.speech.create',
      JSON.stringify({
        kind: 'audio',
        source: 'provider_asset',
        url: 'data:audio/mpeg;base64,AAAA',
      }),
    ),
    [{ kind: 'audio', url: 'data:audio/mpeg;base64,AAAA' }],
  );
  assert.deepEqual(
    extractAgentToolMedia(
      'video.generations.retrieve',
      JSON.stringify({ taskId: 'v3', contentUrl: 'https://cdn.example/v3.mp4' }),
    ),
    [{ kind: 'video', url: 'https://cdn.example/v3.mp4' }],
  );
});

test('maps every voice/music/sfx generation modality to audio artifacts', () => {
  for (const [toolName, modality] of [
    ['mcp__generations__music.create', 'music'],
    ['mcp__generations__speech.create', 'voice'],
    ['sound-effect.generate', 'sfx'],
    ['mcp__generations__audio.translate', 'audio'],
  ] as const) {
    const media = extractAgentToolMedia(
      toolName,
      JSON.stringify({
        generation: { id: `gen-${modality}`, modality },
        results: [
          {
            id: `result-${modality}`,
            resultType: modality,
            resourceSnapshot: { url: `https://cdn.example/${modality}.mp3` },
          },
        ],
        mediaUrls: [`https://cdn.example/${modality}.mp3`],
      }),
    );
    assert.deepEqual(media, [{
      kind: 'audio',
      url: `https://cdn.example/${modality}.mp3`,
      generationId: `gen-${modality}`,
      resultId: `result-${modality}`,
    }]);
  }
});

test('runs one turn through the managed agent runtime and streams artifacts', async () => {
  const updates: AgentGenerationUpdate[] = [];
  const { deps, ensuredModels, createdTitles, sendCalls } = createHarness({
    async send({ onDelta, onToolEvent }) {
      onDelta('Thinking ');
      onDelta('and done');
      const toolEvent: PlaygroundAgentToolEvent = {
        phase: 'stop',
        toolCallId: 'call-1',
        toolName: 'mcp__generations__image.create',
        result: JSON.stringify({
          generation: { id: 'gen-1', modality: 'image' },
          results: [
            {
              resultId: 'result-1',
              resultType: 'image',
              resourceSnapshot: { url: 'https://cdn.example/poster.png' },
            },
          ],
        }),
      };
      onToolEvent(toolEvent);
      return { content: 'final answer' };
    },
  });

  const result = await runPlaygroundAgentTurn(
    {
      prompt: 'make a poster',
      selectedModel: 'gpt-5',
      conversationId: 'creative-session-1',
      agentImageModels: ['gemini-3-pro-image'],
    },
    (update) => updates.push(update),
    deps,
  );

  assert.deepEqual(ensuredModels, ['gpt-5']);
  assert.deepEqual(createdTitles, ['make a poster']);
  assert.equal(sendCalls.length, 1);
  assert.equal(sendCalls[0].sessionId, 'session.1');
  assert.equal(sendCalls[0].model, 'gpt-5');
  assert.match(sendCalls[0].content, /Preferred image generation models: gemini-3-pro-image/u);
  assert.equal(updates[0].stage, 'thinking');
  assert.ok(updates.some((update) => update.stage === 'loading' && update.text === 'Thinking '));
  assert.ok(updates.some(
    (update) => update.stage === 'loading'
      && update.artifacts?.length === 1
      && update.artifacts[0].url === 'https://cdn.example/poster.png',
  ));
  assert.deepEqual(result.artifacts, [{
    kind: 'image',
    url: 'https://cdn.example/poster.png',
    generationId: 'gen-1',
    resultId: 'result-1',
  }]);
  assert.equal(result.text, 'final answer');
  assert.equal(result.stage, 'completed');
  assert.equal(result.modelInfo, 'gpt-5');
});

test('reuses one agent session per conversation and creates fresh ones without a conversation', async () => {
  const { deps, sendCalls } = createHarness();

  await runPlaygroundAgentTurn(
    { prompt: 'first', conversationId: 'conv-1' },
    () => undefined,
    deps,
  );
  await runPlaygroundAgentTurn(
    { prompt: 'second', conversationId: 'conv-1' },
    () => undefined,
    deps,
  );
  await runPlaygroundAgentTurn(
    { prompt: 'third' },
    () => undefined,
    deps,
  );
  await runPlaygroundAgentTurn(
    { prompt: 'fourth' },
    () => undefined,
    deps,
  );

  assert.deepEqual(
    sendCalls.map((call) => call.sessionId),
    ['session.1', 'session.1', 'session.2', 'session.3'],
  );
});

test('a stale cached session is recreated once and the turn is replayed', async () => {
  let failedOnce = false;
  const { deps, sendCalls } = createHarness({
    async send(args) {
      if (args.sessionId === 'session.1' && sendCalls.length > 1 && !failedOnce) {
        failedOnce = true;
        throw Object.assign(new Error('session not found'), {
          problem: { status: 404, code: 40401 },
        });
      }
      args.onDelta('recovered');
      return { content: 'recovered' };
    },
  });

  await runPlaygroundAgentTurn(
    { prompt: 'first', conversationId: 'conv-stale' },
    () => undefined,
    deps,
  );
  const recovered = await runPlaygroundAgentTurn(
    { prompt: 'second', conversationId: 'conv-stale' },
    () => undefined,
    deps,
  );

  assert.equal(recovered.text, 'recovered');
  assert.deepEqual(
    sendCalls.map((call) => call.sessionId),
    ['session.1', 'session.1', 'session.2'],
  );
});

test('empty prompts are rejected before provisioning anything', async () => {
  const { deps, ensuredModels, sendCalls } = createHarness();
  await assert.rejects(
    () => runPlaygroundAgentTurn({ prompt: '  ' }, () => undefined, deps),
    /prompt is required/u,
  );
  assert.equal(ensuredModels.length, 0);
  assert.equal(sendCalls.length, 0);
});
