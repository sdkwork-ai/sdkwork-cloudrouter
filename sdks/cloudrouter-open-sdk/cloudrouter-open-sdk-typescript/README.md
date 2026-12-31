# cloudrouter-open-sdk

SDKWork Cloud Router OpenAI-compatible gateway SDK

## Installation

```bash
npm install @sdkwork/cloudrouter-open-sdk
# or
yarn add @sdkwork/cloudrouter-open-sdk
# or
pnpm add @sdkwork/cloudrouter-open-sdk
```

## Quick Start

```typescript
import { SdkworkAiClient } from '@sdkwork/cloudrouter-open-sdk';

const client = new SdkworkAiClient({
  baseUrl: 'https://api.sdkwork.com',
  timeout: 30000,
});

// Mode A: API Key (recommended for server-to-server calls)
client.setApiKey('your-api-key');

// Use the SDK
const result = await client.recharge.balance.list();
```

## Authentication Modes (Mutually Exclusive)

Choose exactly one mode for the same client instance.

### Mode A: API Key

```typescript
const client = new SdkworkAiClient({ baseUrl: 'https://api.sdkwork.com' });
client.setApiKey('your-api-key');
// Sends: Authorization: Bearer <apiKey>
```

### Mode B: Dual Token

```typescript
const client = new SdkworkAiClient({ baseUrl: 'https://api.sdkwork.com' });
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');
// Sends:
// Authorization: Bearer <authToken>
// Access-Token: <accessToken>
```

> Do not call `setApiKey(...)` together with `setAuthToken(...)` + `setAccessToken(...)` on the same client.

## Configuration (Non-Auth)

```typescript
import { SdkworkAiClient } from '@sdkwork/cloudrouter-open-sdk';

const client = new SdkworkAiClient({
  baseUrl: 'https://api.sdkwork.com',
  timeout: 30000, // Request timeout in ms
  headers: {      // Custom headers
    'X-Custom-Header': 'value',
  },
});
```

## API Modules

- `client.filesAnthropic` - files_anthropic API
- `client.videosZhipu` - videos_zhipu API
- `client.imagesZhipu` - images_zhipu API
- `client.audioAlibaba` - audio_alibaba API
- `client.imagesAlibaba` - images_alibaba API
- `client.videosAlibaba` - videos_alibaba API
- `client.audioVolcengine` - audio_volcengine API
- `client.audioBytedance` - audio_bytedance API
- `client.videosBytedance` - videos_bytedance API
- `client.imagesBytedance` - images_bytedance API
- `client.videosLumaAi` - videos_luma_ai API
- `client.videosVidu` - videos_vidu API
- `client.imagesVidu` - images_vidu API
- `client.audioVidu` - audio_vidu API
- `client.videosJimeng` - videos_jimeng API
- `client.imagesKling` - images_kling API
- `client.imagesMinimax` - images_minimax API
- `client.videosKling` - videos_kling API
- `client.videosPixverse` - videos_pixverse API
- `client.imagesRunway` - images_runway API
- `client.assistants` - assistant API
- `client.audio` - audio API
- `client.batches` - batch API
- `client.chat` - chat API
- `client.completion` - completion API
- `client.container` - container API
- `client.conversation` - conversation API
- `client.embeddings` - embedding API
- `client.files` - file API
- `client.flux3Video` - flux_3_video API
- `client.fluxModel` - flux_model API
- `client.getResult` - get_result API
- `client.imageToVideo` - image_to_video API
- `client.images` - image API
- `client.message` - message API
- `client.models` - model API
- `client.moderations` - moderation API
- `client.music` - music API
- `client.musicGeneration` - music_generation API
- `client.query` - query API
- `client.realtime` - realtime API
- `client.recharge` - recharge API
- `client.responses` - response API
- `client.song` - song API
- `client.soundGeneration` - sound_generation API
- `client.systemone` - systemone API
- `client.t2aV2` - t2a_v2 API
- `client.textToSpeech` - text_to_speech API
- `client.textToImage` - text_to_image API
- `client.textToVideo` - text_to_video API
- `client.threads` - thread API
- `client.tool` - tool API
- `client.uploads` - upload API
- `client.vectorStores` - vector_store API
- `client.videoGeneration` - video_generation API
- `client.video` - video API
- `client.voice` - voice API
- `client.responsesGoogle` - responses_google API
- `client.filesGoogle` - files_google API
- `client.videosGoogle` - videos_google API
- `client.embeddingsGoogle` - embeddings_google API
- `client.chatGoogle` - chat_google API
- `client.imagesGoogle` - images_google API
- `client.audioStabilityAi` - audio_stability_ai API
- `client.imagesStabilityAi` - images_stability_ai API
- `client.videosVolcengine` - videos_volcengine API
- `client.imagesVolcengine` - images_volcengine API
- `client.imagesXai` - images_xai API
- `client.videosXai` - videos_xai API

## Usage Examples

### files_anthropic

```typescript
// Anthropic list files
const anthropicVersion = 'anthropic-version';
const query = {
  before_id: 'before_id',
  after_id: 'after_id',
  limit: 3,
};
const params = {
  ...query,
  anthropicVersion,
};
const result = await client.filesAnthropic.v1.files.list(params);
```

### videos_zhipu

```typescript
// Zhipu retrieve video generation task
const taskId = '1';
const result = await client.videosZhipu.paas.v4.asyncResult.retrieve(taskId);
```

### images_zhipu

```typescript
// Zhipu CogView image generation
const body = {
  model: 'glm-image',
  prompt: 'prompt',
  quality: 'hd',
  size: 'size',
  user_id: 'user_id',
  watermark_enabled: true,
};
const result = await client.imagesZhipu.paas.v4.images.generations.create(body);
```

### audio_alibaba

```typescript
// Alibaba Qwen TTS speech synthesis
const body = {
  input: {
    instructions: 'instructions',
    language_type: 'Auto',
    optimize_instructions: true,
    text: 'text',
    voice: 'voice',
  },
  model: 'model',
  parameters: {
    value: 'value',
  },
};
const result = await client.audioAlibaba.v1.services.aigc.multimodalGeneration.generation.create(body);
```

### images_alibaba

```typescript
// Alibaba Wanx image generation
const body = {
  input: {
    negative_prompt: 'negative_prompt',
    prompt: 'prompt',
  },
  model: 'model',
  parameters: {
    n: 1,
    prompt_extend: true,
    seed: 1,
    size: 'size',
    watermark: true,
  },
};
const xDashScopeAsync = 'enable';
const params = {
  xDashScopeAsync,
};
const result = await client.imagesAlibaba.v1.services.aigc.text2image.imageSynthesis.create(body, params);
```

### videos_alibaba

```typescript
// Alibaba Wan retrieve video generation task
const taskId = '1';
const result = await client.videosAlibaba.v1.tasks.retrieve(taskId);
```

### audio_volcengine

```typescript
// Volcengine create speech
const body = {
  input: 'input',
  instructions: 'instructions',
  model: 'model',
  response_format: 'mp3',
  speed: 1,
  stream_format: 'sse',
  voice: 'voice',
};
const result = await client.audioVolcengine.v3.audio.speech.create(body);
```

### audio_bytedance

```typescript
// ByteDance Seed TTS speech synthesis
const body = {
  req_params: {
    additions: 'additions',
    audio_params: {},
    model: 'model',
    pronunciation_dict: {},
    speaker: 'speaker',
    ssml: 'ssml',
    text: 'text',
    tone: [],
  },
};
const xApiResourceId = 'seed-tts-2.0';
const xApiRequestId = 'X-Api-Request-Id';
const params = {
  xApiResourceId,
  xApiRequestId,
};
const result = await client.audioBytedance.v3.tts.unidirectional.create(body, params);
```

### videos_bytedance

```typescript
// ByteDance Seedance video generation
const body = {
  callback_url: 'callback_url',
  camera_fixed: true,
  content: [
    {},
  ],
  draft: true,
  duration: 1,
  execution_expires_after: 1,
  frames: 1,
  generate_audio: true,
  model: 'model',
  omni_reference_task_type: 'auto',
  output_format: 'mp4',
  priority: 1,
  ratio: '16:9',
  resolution: '480p',
  return_last_frame: true,
  safety_identifier: 'safety_identifier',
  seed: 1,
  service_tier: 'default',
  tools: [
    {},
  ],
  watermark: true,
};
const result = await client.videosBytedance.api.v3.contents.generations.tasks.create(body);
```

### images_bytedance

```typescript
// ByteDance Seedream image generation
const body = {
  background: 'transparent',
  image: 'image',
  layer_decomposition: true,
  model: 'model',
  optimize_prompt_options: {
    mode: 'standard',
  },
  output_format: 'png',
  prompt: 'prompt',
  response_format: 'url',
  sequential_image_generation: 'auto',
  sequential_image_generation_options: {
    max_images: 1,
  },
  size: 'size',
  stream: true,
  tools: [
    {},
  ],
  watermark: true,
};
const result = await client.imagesBytedance.api.v3.images.generations.create(body);
```

### videos_luma_ai

```typescript
// Luma Dream Machine video generation
const body = {
  aspect_ratio: '1:1',
  callback_url: 'callback_url',
  concepts: [
    {},
  ],
  duration: 'duration',
  generation_type: 'video',
  keyframes: {
    frame0: {},
    frame1: {},
  },
  loop: true,
  model: 'ray-2',
  prompt: 'prompt',
  resolution: 'resolution',
};
const result = await client.videosLumaAi.v1.generations.video.create(body);
```

### videos_vidu

```typescript
// Vidu image to video
const body = {
  audio: true,
  callback_url: 'callback_url',
  duration: 1,
  images: [
    'images',
  ],
  is_rec: true,
  meta_data: 'meta_data',
  model: 'model',
  off_peak: true,
  payload: 'payload',
  prompt: 'prompt',
  resolution: 'resolution',
  seed: 1,
  watermark: true,
  wm_position: 1,
  wm_url: 'wm_url',
};
const result = await client.videosVidu.v2.img2video.create(body);
```

### images_vidu

```typescript
// Vidu reference to image
const body = {
  aspect_ratio: 'aspect_ratio',
  bgm: true,
  callback_url: 'callback_url',
  images: [
    'images',
  ],
  model: 'model',
  off_peak: true,
  payload: 'payload',
  prompt: 'prompt',
  resolution: 'resolution',
  seed: 1,
};
const result = await client.imagesVidu.v2.reference2image.create(body);
```

### audio_vidu

```typescript
// Vidu text to audio
const body = {
  bgm: true,
  callback_url: 'callback_url',
  duration: 1,
  model: 'model',
  off_peak: true,
  payload: 'payload',
  prompt: 'prompt',
  seed: 1,
};
const result = await client.audioVidu.v2.text2audio.create(body);
```

### videos_jimeng

```typescript
// Jimeng retrieve video generation task
const taskId = '1';
const result = await client.videosJimeng.v1.tasks.retrieve(taskId);
```

### images_kling

```typescript
// Kling image generation
const body = {
  aspect_ratio: '16:9',
  callback_url: 'callback_url',
  element_list: [
    {},
  ],
  external_task_id: 'external_task_id',
  human_fidelity: 1,
  image: 'image',
  image_fidelity: 1,
  image_reference: 'subject',
  model_name: 'kling-v2-1',
  n: 1,
  negative_prompt: 'negative_prompt',
  prompt: 'prompt',
  resolution: '1k',
  watermark_info: {
    enabled: true,
  },
};
const result = await client.imagesKling.v1.images.generations.create(body);
```

### images_minimax

```typescript
// MiniMax image generation
const body = {
  aspect_ratio: '1:1',
  height: 1,
  model: 'image-01',
  n: 1,
  prompt: 'prompt',
  prompt_optimizer: true,
  response_format: 'url',
  seed: 1,
  subject_reference: [
    {},
  ],
  width: 1,
};
const result = await client.imagesMinimax.v1.imageGeneration.create(body);
```

### videos_kling

```typescript
// Kling create motion control video
const body = {
  callback_url: 'callback_url',
  image: 'image',
  model_name: 'model_name',
  prompt: 'prompt',
  video: 'video',
};
const result = await client.videosKling.kling26.create(body);
```

### videos_pixverse

```typescript
// PixVerse retrieve video generation
const videoId = '1';
const aiTraceId = 'Ai-trace-id';
const params = {
  aiTraceId,
};
const result = await client.videosPixverse.v2.video.result.retrieve(videoId, params);
```

### images_runway

```typescript
// Runway retrieve task
const taskId = '1';
const xRunwayVersion = '2024-11-06';
const params = {
  xRunwayVersion,
};
const result = await client.imagesRunway.v1.tasks.retrieve(taskId, params);
```

### assistant

```typescript
// List assistants
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.assistants.list(params);
```

### audio

```typescript
// List voice consents
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.audio.voiceConsents.list(params);
```

### batch

```typescript
// List batches
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.batches.list(params);
```

### chat

```typescript
// List stored chat completions
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
  model: 'model',
  metadata: 'metadata',
};
const result = await client.chat.completions.list(params);
```

### completion

```typescript
// Create completion
const body = {
  best_of: 1,
  echo: true,
  frequency_penalty: 1,
  logit_bias: {
    value: 1,
  },
  logprobs: 1,
  max_tokens: 1,
  model: 'model',
  n: 1,
  presence_penalty: 1,
  prompt: 'prompt',
  seed: 1,
  stop: 'stop',
  stream: true,
  stream_options: {
    include_usage: true,
  },
  suffix: 'suffix',
  temperature: 1,
  top_p: 1,
  user: 'user',
};
const result = await client.completion.create(body);
```

### container

```typescript
// List containers
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.container.list(params);
```

### conversation

```typescript
// List conversations
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.conversation.list(params);
```

### embedding

```typescript
// Create embeddings
const body = {
  dimensions: 1,
  encoding_format: 'float',
  input: 'input',
  model: 'model',
  user: 'user',
};
const result = await client.embeddings.create(body);
```

### file

```typescript
// MiniMax retrieve video file
const params = {
  file_id: 'file_id',
};
const result = await client.files.retrieve.list(params);
```

### flux_3_video

```typescript
// Black Forest Labs FLUX 3 video generation
const body = {
  aspect_ratio: '21:9',
  draft: true,
  draft_cache: 'draft_cache',
  duration: 1,
  generate_audio: true,
  keyframes: 'keyframes',
  mode: 't2v',
  prompt: 'prompt',
  resolution: 'hd',
  safety_tolerance: 1,
  start_video: 'start_video',
  user: 'user',
  version: 'version',
};
const result = await client.flux3Video.create(body);
```

### flux_model

```typescript
// Black Forest Labs FLUX image generation
const model = 'model';
const body = {
  aspect_ratio: 'aspect_ratio',
  auto_crop: true,
  bottom: 1,
  dilate_pixels: 1,
  disable_pup: true,
  finetune_id: 'finetune_id',
  finetune_strength: 1,
  garment: 'garment',
  grounding: true,
  guidance: 1,
  height: 1,
  image: 'image',
  image_prompt: 'image_prompt',
  image_prompt_strength: 1,
  images: 'images',
  input_image: 'input_image',
  input_image_2: 'input_image_2',
  input_image_3: 'input_image_3',
  input_image_4: 'input_image_4',
  input_image_5: 'input_image_5',
  input_image_6: 'input_image_6',
  input_image_7: 'input_image_7',
  input_image_8: 'input_image_8',
  input_image_blob_path: 'input_image_blob_path',
  left: 1,
  mask: 'mask',
  mode: 'high',
  output_format: 'jpeg',
  person: 'person',
  prompt: 'prompt',
  prompt_upsampling: true,
  raw: true,
  reference_offset_x: 1,
  reference_offset_y: 1,
  resolution: '768sq',
  right: 1,
  safety_tolerance: 1,
  seed: 1,
  steps: 1,
  top: 1,
  user: 'user',
  version: 'version',
  webhook_secret: 'webhook_secret',
  webhook_url: 'webhook_url',
  width: 1,
};
const result = await client.fluxModel.create(model, body);
```

### get_result

```typescript
// Black Forest Labs retrieve generation result
const params = {
  id: 'id',
};
const result = await client.getResult.list(params);
```

### image_to_video

```typescript
// Runway image to video
const body = {
  audio: true,
  bitrate: 'standard',
  cfgScale: 1,
  contentModeration: {
    value: 'value',
  },
  draft: true,
  duration: 1,
  model: 'model',
  negativePrompt: 'negativePrompt',
  outputFormat: 'mp4',
  promptExpansionMode: 'disabled',
  promptImage: 'promptImage',
  promptText: 'promptText',
  proresProfile: '422',
  providerSettings: {
    value: 'value',
  },
  ratio: 'ratio',
  referenceAudio: [
    {},
  ],
  referenceVideos: [
    {},
  ],
  references: [
    {},
  ],
  resolution: '480p',
  seed: 1,
};
const xRunwayVersion = '2024-11-06';
const params = {
  xRunwayVersion,
};
const result = await client.imageToVideo.create(body, params);
```

### image

```typescript
// Create image edit
const body = {
  background: 'transparent',
  complexity: 'low',
  frame_count: 1,
  frame_duration_ms: 1,
  images: [
    'images',
  ],
  input_fidelity: 'high',
  markup: {
    value: 'value',
  },
  mask: {
    value: 'value',
  },
  model: 'model',
  moderation: 'low',
  n: 1,
  output_compression: 1,
  output_format: 'png',
  partial_images: 1,
  prompt: 'prompt',
  quality: 'low',
  safety_identifier: 'safety_identifier',
  size: 'size',
  stream: true,
  svg: {
    value: 'value',
  },
  user: 'user',
};
const result = await client.images.edits.create(body);
```

### message

```typescript
// Anthropic list message batches
const anthropicVersion = 'anthropic-version';
const query = {
  before_id: 'before_id',
  after_id: 'after_id',
  limit: 3,
};
const params = {
  ...query,
  anthropicVersion,
};
const result = await client.message.batches.list(params);
```

### model

```typescript
// List models
const params = {
  channel: 'llm',
};
const result = await client.models.list(params);
```

### moderation

```typescript
// Create moderation
const body = {
  input: 'input',
  model: 'model',
};
const result = await client.moderations.create(body);
```

### music

```typescript
// Suno music generation
const body = {
  callback_url: 'callback_url',
  duration: 1,
  model: 'model',
  negative_tags: 'negative_tags',
  prompt: 'prompt',
  tags: 'tags',
  title: 'title',
};
const result = await client.music.generations.create(body);
```

### music_generation

```typescript
// Minimax create music generation
const body = {
  audio_base64: 'audio_base64',
  audio_setting: {
    bitrate: 32000,
    format: 'mp3',
    sample_rate: 16000,
  },
  audio_url: 'audio_url',
  cover_feature_id: 'cover_feature_id',
  is_instrumental: true,
  lyrics: 'lyrics',
  lyrics_optimizer: true,
  model: 'music-3.0',
  output_format: 'url',
  prompt: 'prompt',
  stream: true,
};
const result = await client.musicGeneration.create(body);
```

### query

```typescript
// MiniMax retrieve video generation task
const params = {
  task_id: 'task_id',
};
const result = await client.query.videoGeneration.list(params);
```

### realtime

```typescript
// Create realtime call
const body = {
  metadata: {
    value: 'value',
  },
  sdp: 'sdp',
  session: 'session',
};
const result = await client.realtime.calls.create(body);
```

### recharge

```typescript
// Relay recharge balance
const result = await client.recharge.balance.list();
```

### response

```typescript
// Create response
const body = {
  background: true,
  conversation: 'conversation',
  include: [
    'include',
  ],
  input: 'input',
  instructions: 'instructions',
  max_output_tokens: 1,
  max_tool_calls: 1,
  metadata: {
    value: 'value',
  },
  model: 'model',
  parallel_tool_calls: true,
  previous_response_id: 'previous_response_id',
  prompt: {
    id: 'id',
    variables: {},
    version: 'version',
  },
  prompt_cache_key: 'prompt_cache_key',
  reasoning: {
    effort: 'none',
    summary: 'auto',
  },
  service_tier: 'auto',
  store: true,
  stream: true,
  temperature: 1,
  text: {
    format: {},
  },
  tool_choice: 'tool_choice',
  tools: [
    {},
  ],
  top_logprobs: 1,
  top_p: 1,
  truncation: 'auto',
  user: 'user',
};
const result = await client.responses.create(body);
```

### song

```typescript
// Mureka song generation
const body = {
  callback_url: 'callback_url',
  duration: 1,
  lyrics: 'lyrics',
  model: 'model',
  prompt: 'prompt',
  reference_audio_url: 'reference_audio_url',
  tags: [
    'tags',
  ],
  title: 'title',
};
const result = await client.song.generate.create(body);
```

### sound_generation

```typescript
// Generate sound effect
const body = {
  duration_seconds: 1,
  loop: true,
  model_id: 'eleven_text_to_sound_v2',
  prompt_influence: 1,
  text: 'text',
};
const params = {
  output_format: 'output_format',
};
const result = await client.soundGeneration.create(body, params);
```

### systemone

```typescript
// TypeSafe AI System One decision
const body = {
  model: 'model',
  questions: {
    value: {},
  },
  state: 'state',
};
const result = await client.systemone.create(body);
```

### t2a_v2

```typescript
// MiniMax speech synthesis
const body = {
  audio_setting: {
    value: 'value',
  },
  language_boost: 'language_boost',
  model: 'speech-2.8-hd',
  output_format: 'url',
  pronunciation_dict: {
    value: 'value',
  },
  stream: true,
  stream_options: {
    exclude_aggregated_audio: true,
  },
  subtitle_enable: true,
  subtitle_type: 'sentence',
  text: 'text',
  text_normalization_mode: 'basic',
  timbre_weights: [
    {},
  ],
  voice_modify: {
    intensity: 1,
    pitch: 1,
    sound_effects: 'spacious_echo',
    timbre: 1,
  },
  voice_setting: {
    value: 'value',
  },
};
const result = await client.t2aV2.create(body);
```

### text_to_speech

```typescript
// Synthesize speech
const voiceId = '1';
const body = {
  apply_language_text_normalization: true,
  apply_text_normalization: 'auto',
  audio_effects: {
    background_noise_id: 'background_noise_id',
    distance: 1,
    environment_id: 'environment_id',
    filter_preset_id: 'filter_preset_id',
    pan: 1,
    send_level: 1,
  },
  language_code: 'language_code',
  model_id: 'model_id',
  next_request_ids: [
    'next_request_ids',
  ],
  next_text: 'next_text',
  previous_request_ids: [
    'previous_request_ids',
  ],
  previous_text: 'previous_text',
  pronunciation_dictionary_locators: [
    {},
  ],
  seed: 1,
  text: 'text',
  use_pvc_as_ivc: true,
  voice_settings: {
    clone_strength: 1,
    similarity_boost: 1,
    speed: 1,
    stability: 1,
    style: 1,
    use_speaker_boost: true,
  },
};
const params = {
  output_format: 'output_format',
};
const result = await client.textToSpeech.update(voiceId, body, params);
```

### text_to_image

```typescript
// Runway image generation
const body = {
  background: 'transparent',
  backgroundColor: 'backgroundColor',
  colors: [
    'colors',
  ],
  contentModeration: {
    value: 'value',
  },
  edit: true,
  grounding: true,
  maskUri: 'maskUri',
  model: 'model',
  outputCount: 1,
  outputFormat: 'webp',
  preciseEdit: true,
  promptText: 'promptText',
  quality: 'low',
  ratio: 'ratio',
  referenceImages: [
    {},
  ],
  seed: 1,
  thinkingLevel: 'minimal',
};
const xRunwayVersion = '2024-11-06';
const params = {
  xRunwayVersion,
};
const result = await client.textToImage.create(body, params);
```

### text_to_video

```typescript
// Runway text to video
const body = {
  audio: true,
  bitrate: 'standard',
  cfgScale: 1,
  contentModeration: {
    value: 'value',
  },
  draft: true,
  draftTaskId: 'draftTaskId',
  duration: 1,
  model: 'model',
  negativePrompt: 'negativePrompt',
  outputFormat: 'mp4',
  promptExpansionMode: 'disabled',
  promptText: 'promptText',
  proresProfile: '422',
  providerSettings: {
    value: 'value',
  },
  ratio: 'ratio',
  referenceAudio: [
    {},
  ],
  referenceVideos: [
    {},
  ],
  references: [
    {},
  ],
  resolution: '480p',
  seed: 1,
};
const xRunwayVersion = '2024-11-06';
const params = {
  xRunwayVersion,
};
const result = await client.textToVideo.create(body, params);
```

### thread

```typescript
// Create thread
const body = {
  messages: [
    {},
  ],
  metadata: {
    value: 'value',
  },
  tool_resources: 'tool_resources',
};
const result = await client.threads.create(body);
```

### tool

```typescript
// Fetch a web page
const body = {
  url: 'url',
};
const result = await client.tool.fetch.create(body);
```

### upload

```typescript
// Create upload
const body = {
  bytes: 1,
  expires_after: {
    value: 'value',
  },
  filename: 'filename',
  mime_type: 'mime_type',
  purpose: 'purpose',
};
const result = await client.uploads.create(body);
```

### vector_store

```typescript
// List vector stores
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.vectorStores.list(params);
```

### video_generation

```typescript
// MiniMax video generation
const body = {
  callback_url: 'callback_url',
  duration: 1,
  fast_pretreatment: true,
  first_frame_image: 'first_frame_image',
  last_frame_image: 'last_frame_image',
  model: 'MiniMax-Hailuo-2.3',
  prompt: 'prompt',
  prompt_optimizer: true,
  resolution: '720P',
};
const result = await client.videoGeneration.create(body);
```

### video

```typescript
// List videos
const params = {
  limit: 1,
  order: 'asc',
  after: 'after',
  before: 'before',
};
const result = await client.video.list(params);
```

### voice

```typescript
// Create an instant voice clone
const body = new FormData();
const result = await client.voice.add.create(body);
```

### responses_google

```typescript
// Google Gemini list cached contents
const params = {
  pageSize: 1,
  pageToken: 'pageToken',
};
const result = await client.responsesGoogle.cachedContents.list(params);
```

### files_google

```typescript
// Google Gemini list files
const params = {
  pageSize: 1,
  pageToken: 'pageToken',
};
const result = await client.filesGoogle.files.list(params);
```

### videos_google

```typescript
// Google Gemini retrieve video operation (Veo)
const model = 'model';
const operationId = '1';
const result = await client.videosGoogle.models.operations.retrieve(model, operationId);
```

### embeddings_google

```typescript
// Google Gemini batch embed contents
const model = 'model';
const body = {
  requests: [
    {},
  ],
};
const result = await client.embeddingsGoogle.models.modelBatchEmbedContents.create(model, body);
```

### chat_google

```typescript
// Google Gemini count tokens
const model = 'model';
const body = {
  contents: [
    {},
  ],
  generateContentRequest: {
    cachedContent: 'cachedContent',
    contents: [],
    continuationToken: 'continuationToken',
    generationConfig: {},
    labels: {},
    model: 'model',
    safetySettings: [],
    serviceTier: 'unspecified',
    store: true,
    systemInstruction: {},
    toolConfig: {},
    tools: [],
  },
};
const result = await client.chatGoogle.models.modelCountTokens.create(model, body);
```

### images_google

```typescript
// Google Gemini image generation
const model = 'model';
const body = {
  instances: [
    {},
  ],
  parameters: {
    aspectRatio: 'aspectRatio',
    personGeneration: 'personGeneration',
    sampleCount: 1,
  },
};
const result = await client.imagesGoogle.models.modelPredict.create(model, body);
```

### audio_stability_ai

```typescript
// Stability AI text-to-audio (music and sound effects)
const body = new FormData();
const result = await client.audioStabilityAi.audio.stableAudio2.textToAudio.create(body);
```

### images_stability_ai

```typescript
// Stability AI image generation
const mode = 'mode';
const body = new FormData();
const accept = 'application/json';
const params = {
  accept,
};
const result = await client.imagesStabilityAi.stableImage.generate.update(mode, body, params);
```

### videos_volcengine

```typescript
// Volcengine Ark content generation task
const body = {
  callback_url: 'callback_url',
  camera_fixed: true,
  content: [
    {},
  ],
  draft: true,
  duration: 1,
  execution_expires_after: 1,
  frames: 1,
  generate_audio: true,
  model: 'model',
  omni_reference_task_type: 'auto',
  output_format: 'mp4',
  priority: 1,
  ratio: '16:9',
  resolution: '480p',
  return_last_frame: true,
  safety_identifier: 'safety_identifier',
  seed: 1,
  service_tier: 'default',
  tools: [
    {},
  ],
  watermark: true,
};
const result = await client.videosVolcengine.api.v3.contents.generations.tasks.create(body);
```

### images_volcengine

```typescript
// Volcengine Ark image generation
const body = {
  background: 'transparent',
  image: 'image',
  layer_decomposition: true,
  model: 'model',
  optimize_prompt_options: {
    mode: 'standard',
  },
  output_format: 'png',
  prompt: 'prompt',
  response_format: 'url',
  sequential_image_generation: 'auto',
  sequential_image_generation_options: {
    max_images: 1,
  },
  size: 'size',
  stream: true,
  tools: [
    {},
  ],
  watermark: true,
};
const result = await client.imagesVolcengine.api.v3.images.generations.create(body);
```

### images_xai

```typescript
// xAI Grok Imagine image edit
const body = {
  aspect_ratio: '1:1',
  deferred: true,
  image: {
    file_id: 'file_id',
    url: 'url',
  },
  images: [
    {},
  ],
  model: 'model',
  n: 1,
  output: {
    value: 'value',
  },
  prompt: 'prompt',
  resolution: '1k',
  response_format: 'url',
  storage_options: {
    value: 'value',
  },
  user: 'user',
};
const result = await client.imagesXai.v1.images.edits.create(body);
```

### videos_xai

```typescript
// xAI Grok Imagine video edit
const body = {
  model: 'model',
  output: {
    value: 'value',
  },
  prompt: 'prompt',
  storage_options: {
    value: 'value',
  },
  user: 'user',
  video: {
    file_id: 'file_id',
    url: 'url',
  },
};
const result = await client.videosXai.v1.videos.edits.create(body);
```

## Error Handling

```typescript
import { SdkworkAiClient, NetworkError, TimeoutError, AuthenticationError } from '@sdkwork/cloudrouter-open-sdk';

try {
  const result = await client.recharge.balance.list();
} catch (error) {
  if (error instanceof AuthenticationError) {
    console.error('Authentication failed:', error.message);
  } else if (error instanceof TimeoutError) {
    console.error('Request timed out:', error.message);
  } else if (error instanceof NetworkError) {
    console.error('Network error:', error.message);
  } else {
    throw error;
  }
}
```

## Publishing

This SDK includes cross-platform publish scripts in `bin/`:
- `bin/publish-core.mjs`
- `bin/publish.sh`
- `bin/publish.ps1`

TypeScript check and publish commands materialize workspace dependency versions in a temporary tarball with pnpm. They reject local-only dependency protocols before npm publication and do not rewrite the source `package.json`.

### Check

```bash
./bin/publish.sh --action check
```

### Publish

```bash
./bin/publish.sh --action publish --channel release
```

```powershell
.\bin\publish.ps1 --action publish --channel test --dry-run
```

> Set `NPM_TOKEN` (and optional `NPM_REGISTRY_URL`) before release publish.

## License

MIT

## Regeneration Contract

- HTTP/OpenAPI generator-owned files are tracked in `.sdkwork/sdkwork-generator-manifest.json`.
- HTTP/OpenAPI generation also writes `.sdkwork/sdkwork-generator-changes.json` so automation can inspect created, updated, deleted, unchanged, scaffolded, and backed-up files plus the classified impact areas, verification plan, and execution decision for the latest generation.
- HTTP/OpenAPI apply mode also writes `.sdkwork/sdkwork-generator-report.json` with the full execution report, including `schemaVersion`, `generator`, stable artifact paths, and the execution handoff commands that match CLI `--json` output.
- CLI JSON output also includes an execution handoff with concrete next commands, including reviewed apply commands for dry-run flows.
- Put HTTP/OpenAPI hand-written wrappers, adapters, and orchestration in `custom/`.
- Files scaffolded under `custom/` are created once and preserved across HTTP/OpenAPI regenerations.
- If an HTTP/OpenAPI generated-owned file was modified locally, its previous content is copied to `.sdkwork/manual-backups/` before overwrite or removal.
- RPC SDK source workspaces use convention-first evidence by default: RPC SDK family naming, language workspace naming, `rpc/*.manifest.json`, proto source references, generated client source, and native package manifests.
- Use `sdkgen inspect --protocol rpc` to verify RPC convention evidence. Request persisted generator evidence only with `--emit-control-plane` for release, CI, audit, or migration workflows; evidence paths are derived by generator convention.

<!-- sdkwork:sdk-docs:start -->
<!-- sdkwork-docs:hash=b8aa618c46d0dab2867b1ab2acbe50f13989fe9305173c650152b00df108a508 template=1 -->
## cloudrouter-open-sdk — TypeScript

> Generated by `sdkwork-specs/tools/sync-sdk-docs.mjs` from `sdk-manifest.json` and the generated language package. Do not edit by hand.

### Package

| Fact | Value |
| --- | --- |
| SDK family | `cloudrouter-open-sdk` |
| Language | TypeScript (`typescript`) |
| Consumer package | `@sdkwork/cloudrouter-open-sdk` |
| Transport package | `cloudrouter-open-sdk-generated-typescript` |
| Workspace | `cloudrouter-open-sdk-typescript` |
| Generated output | `cloudrouter-open-sdk-typescript/generated/server-openapi` |
| Materialization | materialized |
| API authority | `sdkwork-cloudrouter.ai` |
| API prefix | `/v1` |
| Auth modes | api-key-or-dual-token |

### Install

```bash
npm install @sdkwork/cloudrouter-open-sdk
```

### Quick Start

Excerpt from the generated package README (`cloudrouter-open-sdk-typescript/generated/server-openapi/README.md`):

```typescript
import { SdkworkAiClient } from '@sdkwork/cloudrouter-open-sdk';

const client = new SdkworkAiClient({
  baseUrl: 'https://api.sdkwork.com',
  timeout: 30000,
});

// Mode A: API Key (recommended for server-to-server calls)
client.setApiKey('your-api-key');

// Use the SDK
const result = await client.recharge.balance.list();
```

### Authentication

Declared auth modes: api-key-or-dual-token.

- Credentials are bound once at bootstrap through the generated token manager hook or credential provider; never pass raw auth headers per call.
- Tenant/organization context is derived by the server from verified tokens; do not send tenant selector parameters.
- Errors follow the SDKWork `ProblemDetail` shape (`code`, `traceId`, optional `i18nKey`/`locale`).

### Agent And Machine Entrypoints

- Family agent guide: [AGENTS.md](../AGENTS.md)
- Capability index: [sdk-capabilities.json](../sdk-capabilities.json)
- Integration skill: [cloudrouter-open-sdk-integration/SKILL.md](../skills/cloudrouter-open-sdk-integration/SKILL.md)
- Generated package README: `cloudrouter-open-sdk-typescript/generated/server-openapi/README.md`

### License

`AGPL-3.0-or-later` — see repository [LICENSE](../../../LICENSE).
<!-- sdkwork:sdk-docs:end -->
