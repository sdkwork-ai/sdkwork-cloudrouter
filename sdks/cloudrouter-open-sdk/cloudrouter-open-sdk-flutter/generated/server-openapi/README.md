# cloudrouter-open-sdk (Flutter)

SDKWork Cloud Router OpenAI-compatible gateway SDK flutter generated transport SDK

## Installation

Add to `pubspec.yaml`:

```yaml
dependencies:
  cloudrouter_open_sdk: ^0.1.0
```

## Quick Start

```dart
import 'package:cloudrouter_open_sdk/cloudrouter_open_sdk.dart';

final client = SdkworkAiClient.withBaseUrl(baseUrl: 'https://api.sdkwork.com');
client.setApiKey('your-api-key');

// Use the SDK
final result = await client.recharge.listBalance();
print(result);
```

## Authentication Modes (Mutually Exclusive)

Choose exactly one mode for the same client instance.

### Mode A: API Key

```dart
final client = SdkworkAiClient.withBaseUrl(baseUrl: 'https://api.sdkwork.com');
client.setApiKey('your-api-key');
// Sends: Authorization: Bearer <apiKey>
```

### Mode B: Dual Token

```dart
final client = SdkworkAiClient.withBaseUrl(baseUrl: 'https://api.sdkwork.com');
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');
// Sends:
// Authorization: Bearer <authToken>
// Access-Token: <accessToken>
```

> Do not call `setApiKey(...)` together with `setAuthToken(...)` + `setAccessToken(...)` on the same client.

## Configuration (Non-Auth)

```dart
final client = SdkworkAiClient.withBaseUrl(baseUrl: 'https://api.sdkwork.com');

// Set custom headers
client.setHeader('X-Custom-Header', 'value');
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
```dart
// Anthropic list files
final params = <String, dynamic>{
  'before_id': '1',
  'after_id': '1',
  'limit': 3,
};
final anthropicVersion = 'anthropic-version';
final result = await client.filesAnthropic.getListV1Files(params, anthropicVersion);
print(result);
```

### videos_zhipu
```dart
// Zhipu retrieve video generation task
final taskId = '1';
final result = await client.videosZhipu.retrieveAsyncResult(taskId);
print(result);
```

### images_zhipu
```dart
// Zhipu CogView image generation
final body = ZhipuImageGenerationRequest(
  model: 'glm-image',
  prompt: 'prompt',
  quality: 'hd',
  size: 'size',
  userId: '1',
  watermarkEnabled: false,
);
final result = await client.imagesZhipu.createGeneration(body);
print(result);
```

### audio_alibaba
```dart
// Alibaba Qwen TTS speech synthesis
final body = AlibabaSpeechRequest(
  input: { 'instructions': 'instructions', 'language_type': 'Auto', 'optimize_instructions': true, 'text': 'text', 'voice': 'voice' },
  model: 'model',
  parameters: { 'value': 'value' },
);
final result = await client.audioAlibaba.createGeneration(body);
print(result);
```

### images_alibaba
```dart
// Alibaba Wanx image generation
final body = AlibabaImageGenerationRequest(
  input: { 'negative_prompt': 'negative-prompt', 'prompt': 'prompt' },
  model: 'model',
  parameters: { 'n': 1, 'prompt_extend': false, 'seed': 3, 'size': 'size', 'watermark': true },
);
final xDashScopeAsync = 'enable';
final result = await client.imagesAlibaba.createImageSynthesi(body, xDashScopeAsync);
print(result);
```

### videos_alibaba
```dart
// Alibaba Wan retrieve video generation task
final taskId = '1';
final result = await client.videosAlibaba.retrieveTask(taskId);
print(result);
```

### audio_volcengine
```dart
// Volcengine create speech
final body = OpenAiSpeechCreateRequest(
  input: 'input',
  instructions: 'instructions',
  model: 'model',
  responseFormat: 'mp3',
  speed: 5.0,
  streamFormat: 'sse',
  voice: 'voice',
);
final result = await client.audioVolcengine.createSpeech(body);
print(result);
```

### audio_bytedance
```dart
// ByteDance Seed TTS speech synthesis
final body = BytedanceSpeechRequest(
  reqParams: { 'additions': 'additions', 'audio_params': { 'format': 'mp3', 'loudness_rate': 2, 'sample_rate': 3, 'speech_rate': 4 }, 'model': 'model', 'pronunciation_dict': { 'value': 'value' }, 'speaker': 'speaker', 'ssml': 'ssml', 'text': 'text', 'tone': ['tone'] },
);
final xApiResourceId = 'seed-tts-2.0';
final xApiRequestId = 'X-Api-Request-Id';
final result = await client.audioBytedance.createUnidirectional(body, xApiResourceId, xApiRequestId);
print(result);
```

### videos_bytedance
```dart
// ByteDance Seedance video generation
final body = BytedanceVideoGenerationRequest(
  callbackUrl: 'https://example.com',
  cameraFixed: false,
  content: [ArkContentPart()],
  draft: false,
  duration: 5,
  executionExpiresAfter: 6,
  frames: 7,
  generateAudio: false,
  model: 'model',
  omniReferenceTaskType: 'auto',
  outputFormat: 'mp4',
  priority: 12,
  ratio: '16:9',
  resolution: '480p',
  returnLastFrame: true,
  safetyIdentifier: 'safety-identifier',
  seed: 17,
  serviceTier: 'default',
  tools: [ArkWebSearchTool()],
  watermark: false,
);
final result = await client.videosBytedance.createApiV3ContentsGenerationsTask(body);
print(result);
```

### images_bytedance
```dart
// ByteDance Seedream image generation
final body = BytedanceImageGenerationRequest(
  background: 'transparent',
  image: 'image',
  layerDecomposition: true,
  model: 'model',
  optimizePromptOptions: { 'mode': 'standard' },
  outputFormat: 'png',
  prompt: 'prompt',
  responseFormat: 'url',
  sequentialImageGeneration: 'auto',
  sequentialImageGenerationOptions: { 'max_images': 1 },
  size: 'size',
  stream: false,
  tools: [ArkWebSearchTool()],
  watermark: false,
);
final result = await client.imagesBytedance.createApiV3ImagesGeneration(body);
print(result);
```

### videos_luma_ai
```dart
// Luma Dream Machine video generation
final body = LumaVideoGenerationRequest(
  aspectRatio: '1:1',
  callbackUrl: 'https://example.com',
  concepts: [LumaConcept()],
  duration: 'duration',
  generationType: 'video',
  keyframes: { 'frame0': { 'id': '00000000-0000-0000-0000-000000000001', 'type': 'image', 'url': 'https://example.com' }, 'frame1': { 'id': '00000000-0000-0000-0000-000000000001', 'type': 'image', 'url': 'https://example.com' } },
  loop: true,
  model: 'ray-2',
  prompt: 'prompt',
  resolution: 'resolution',
);
final result = await client.videosLumaAi.createVideo(body);
print(result);
```

### videos_vidu
```dart
// Vidu image to video
final body = ViduImageToVideoRequest(
  audio: true,
  callbackUrl: 'callback-url',
  duration: 3,
  images: ['images'],
  isRec: true,
  metaData: 'meta-data',
  model: 'model',
  offPeak: false,
  payload: 'payload',
  prompt: 'prompt',
  resolution: 'resolution',
  seed: 12,
  watermark: true,
  wmPosition: 14,
  wmUrl: 'wm-url',
);
final result = await client.videosVidu.createImg2video(body);
print(result);
```

### images_vidu
```dart
// Vidu reference to image
final body = ViduReferenceToImageRequest(
  aspectRatio: 'aspect-ratio',
  bgm: false,
  callbackUrl: 'callback-url',
  images: ['images'],
  model: 'model',
  offPeak: false,
  payload: 'payload',
  prompt: 'prompt',
  resolution: 'resolution',
  seed: 10,
);
final result = await client.imagesVidu.createReference2image(body);
print(result);
```

### audio_vidu
```dart
// Vidu text to audio
final body = ViduTextToAudioRequest(
  bgm: true,
  callbackUrl: 'callback-url',
  duration: 3.0,
  model: 'model',
  offPeak: true,
  payload: 'payload',
  prompt: 'prompt',
  seed: 8,
);
final result = await client.audioVidu.createText2audio(body);
print(result);
```

### videos_jimeng
```dart
// Jimeng retrieve video generation task
final taskId = '1';
final result = await client.videosJimeng.listV1Tasks(taskId);
print(result);
```

### images_kling
```dart
// Kling image generation
final body = KlingImageGenerationRequest(
  aspectRatio: '16:9',
  callbackUrl: 'callback-url',
  elementList: [KlingElementReference()],
  externalTaskId: '1',
  humanFidelity: 5.0,
  image: 'image',
  imageFidelity: 7.0,
  imageReference: 'subject',
  modelName: 'kling-v2-1',
  n: 10,
  negativePrompt: 'negative-prompt',
  prompt: 'prompt',
  resolution: '1k',
  watermarkInfo: { 'enabled': true },
);
final result = await client.imagesKling.createV1ImagesGeneration(body);
print(result);
```

### images_minimax
```dart
// MiniMax image generation
final body = MinimaxImageGenerationRequest(
  aspectRatio: '1:1',
  height: 2,
  model: 'image-01',
  n: 4,
  prompt: 'prompt',
  promptOptimizer: false,
  responseFormat: 'url',
  seed: 8,
  subjectReference: [{ 'value': 'value' }],
  width: 10,
);
final result = await client.imagesMinimax.createV1ImageGeneration(body);
print(result);
```

### videos_kling
```dart
// Kling create motion control video
final body = KlingMotionControlRequest(
  callbackUrl: 'callback-url',
  image: 'image',
  modelName: 'name',
  prompt: 'prompt',
  video: 'video',
);
final result = await client.videosKling.createKling(body);
print(result);
```

### videos_pixverse
```dart
// PixVerse retrieve video generation
final videoId = '1';
final aiTraceId = 'Ai-trace-id';
final result = await client.videosPixverse.retrieveResult(videoId, aiTraceId);
print(result);
```

### images_runway
```dart
// Runway retrieve task
final taskId = '1';
final xRunwayVersion = '2024-11-06';
final result = await client.imagesRunway.listV1Tasks(taskId, xRunwayVersion);
print(result);
```

### assistant
```dart
// List assistants
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.assistants.list(params);
print(result);
```

### audio
```dart
// List voice consents
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.audio.getListVoiceConsents(params);
print(result);
```

### batch
```dart
// List batches
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.batches.list(params);
print(result);
```

### chat
```dart
// List stored chat completions
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
  'model': 'model',
  'metadata': 'metadata',
};
final result = await client.chat.list(params);
print(result);
```

### completion
```dart
// Create completion
final body = OpenAiCompletionCreateRequest(
  bestOf: 1,
  echo: false,
  frequencyPenalty: 3.0,
  logitBias: { 'value': 1.0 },
  logprobs: 5,
  maxTokens: 6,
  model: 'model',
  n: 8,
  presencePenalty: 9.0,
  prompt: 'prompt',
  seed: 11,
  stop: 'stop',
  stream: true,
  streamOptions: { 'include_usage': true },
  suffix: 'suffix',
  temperature: 16.0,
  topP: 17.0,
  user: 'user',
);
final result = await client.completion.create(body);
print(result);
```

### container
```dart
// List containers
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.container.list(params);
print(result);
```

### conversation
```dart
// List conversations
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.conversation.list(params);
print(result);
```

### embedding
```dart
// Create embeddings
final body = OpenAiEmbeddingsRequest(
  dimensions: 1,
  encodingFormat: 'float',
  input: 'input',
  model: 'model',
  user: 'user',
);
final result = await client.embeddings.create(body);
print(result);
```

### file
```dart
// MiniMax retrieve video file
final params = <String, dynamic>{
  'file_id': '1',
};
final result = await client.files.listRetrieve(params);
print(result);
```

### flux_3_video
```dart
// Black Forest Labs FLUX 3 video generation
final body = BlackForestLabsVideoGenerationRequest(
  aspectRatio: '21:9',
  draft: false,
  draftCache: 'draft-cache',
  duration: 4,
  generateAudio: true,
  keyframes: 'keyframes',
  mode: 't2v',
  prompt: 'prompt',
  resolution: 'hd',
  safetyTolerance: 10,
  startVideo: 'start-video',
  user: 'user',
  version: 'version',
);
final result = await client.flux3Video.createFlux3Video(body);
print(result);
```

### flux_model
```dart
// Black Forest Labs FLUX image generation
final model = 'model';
final body = BlackForestLabsImageGenerationRequest(
  aspectRatio: 'aspect-ratio',
  autoCrop: false,
  bottom: 3,
  dilatePixels: 4,
  disablePup: true,
  finetuneId: '1',
  finetuneStrength: 7.0,
  garment: 'garment',
  grounding: true,
  guidance: 10.0,
  height: 11,
  image: 'image',
  imagePrompt: 'image-prompt',
  imagePromptStrength: 14.0,
  images: 'images',
  inputImage: 'input-image',
  inputImage2: 'input-image-2',
  inputImage3: 'input-image-3',
  inputImage4: 'input-image-4',
  inputImage5: 'input-image-5',
  inputImage6: 'input-image-6',
  inputImage7: 'input-image-7',
  inputImage8: 'input-image-8',
  inputImageBlobPath: 'input-image-blob-path',
  left: 25,
  mask: 'mask',
  mode: 'high',
  outputFormat: 'jpeg',
  person: 'person',
  prompt: 'prompt',
  promptUpsampling: true,
  raw: false,
  referenceOffsetX: 33,
  referenceOffsetY: 34,
  resolution: '768sq',
  right: 36,
  safetyTolerance: 37,
  seed: 38,
  steps: 39,
  top: 40,
  user: 'user',
  version: 'version',
  webhookSecret: 'webhook-secret',
  webhookUrl: 'https://example.com',
  width: 45,
);
final result = await client.fluxModel.createFluxModel(model, body);
print(result);
```

### get_result
```dart
// Black Forest Labs retrieve generation result
final params = <String, dynamic>{
  'id': '1',
};
final result = await client.getResult.listGetResult(params);
print(result);
```

### image_to_video
```dart
// Runway image to video
final body = RunwayImageToVideoRequest(
  audio: true,
  bitrate: 'standard',
  cfgScale: 3.0,
  contentModeration: { 'value': 'value' },
  draft: true,
  duration: 6,
  model: 'model',
  negativePrompt: 'negativeprompt',
  outputFormat: 'mp4',
  promptExpansionMode: 'disabled',
  promptImage: 'promptimage',
  promptText: 'prompttext',
  proresProfile: '422',
  providerSettings: { 'value': 'value' },
  ratio: 'ratio',
  referenceAudio: [{ 'value': 'value' }],
  referenceVideos: [{ 'value': 'value' }],
  references: [{ 'value': 'value' }],
  resolution: '480p',
  seed: 20,
);
final xRunwayVersion = '2024-11-06';
final result = await client.imageToVideo.createImageToVideo(body, xRunwayVersion);
print(result);
```

### image
```dart
// Create image edit
final body = OpenAiImageEditRequest(
  background: 'transparent',
  complexity: 'low',
  frameCount: 3,
  frameDurationMs: 4,
  images: [OpenAiImageReferenceInput()],
  inputFidelity: 'high',
  markup: { 'value': 'value' },
  mask: { 'value': 'value' },
  model: 'model',
  moderation: 'low',
  n: 11,
  outputCompression: 12,
  outputFormat: 'png',
  partialImages: 14,
  prompt: 'prompt',
  quality: 'low',
  safetyIdentifier: 'safety-identifier',
  size: 'size',
  stream: true,
  svg: { 'value': 'value' },
  user: 'user',
);
final result = await client.images.createEdit(body);
print(result);
```

### message
```dart
// Anthropic list message batches
final params = <String, dynamic>{
  'before_id': '1',
  'after_id': '1',
  'limit': 3,
};
final anthropicVersion = 'anthropic-version';
final result = await client.message.getListBatches(params, anthropicVersion);
print(result);
```

### model
```dart
// List models
final params = <String, dynamic>{
  'channel': 'llm',
};
final result = await client.models.list(params);
print(result);
```

### moderation
```dart
// Create moderation
final body = OpenAiModerationCreateRequest(
  input: 'input',
  model: 'model',
);
final result = await client.moderations.create(body);
print(result);
```

### music
```dart
// Suno music generation
final body = SunoMusicGenerationRequest(
  callbackUrl: 'callback-url',
  duration: 2.0,
  model: 'model',
  negativeTags: 'negative-tags',
  prompt: 'prompt',
  tags: 'tags',
  title: 'title',
);
final result = await client.music.createGeneration(body);
print(result);
```

### music_generation
```dart
// Minimax create music generation
final body = MiniMaxMusicGenerationRequest(
  audioBase64: 'audio-base64',
  audioSetting: { 'bitrate': 32000, 'format': 'mp3', 'sample_rate': 16000 },
  audioUrl: 'audio-url',
  coverFeatureId: '1',
  isInstrumental: true,
  lyrics: 'lyrics',
  lyricsOptimizer: true,
  model: 'music-3.0',
  outputFormat: 'url',
  prompt: 'prompt',
  stream: true,
);
final result = await client.musicGeneration.createMusicGeneration(body);
print(result);
```

### query
```dart
// MiniMax retrieve video generation task
final params = <String, dynamic>{
  'task_id': '1',
};
final result = await client.query.listVideoGeneration(params);
print(result);
```

### realtime
```dart
// Create realtime call
final body = OpenAiRealtimeCallCreateRequest(
  metadata: { 'value': 'value' },
  sdp: 'sdp',
  session: 'session',
);
final result = await client.realtime.createCall(body);
print(result);
```

### recharge
```dart
// Relay recharge balance
final result = await client.recharge.listBalance();
print(result);
```

### response
```dart
// Create response
final body = OpenAiResponsesRequest(
  background: true,
  conversation: 'conversation',
  include: ['include'],
  input: 'input',
  instructions: 'instructions',
  maxOutputTokens: 6,
  maxToolCalls: 7,
  metadata: { 'value': 'value' },
  model: 'model',
  parallelToolCalls: false,
  previousResponseId: '1',
  prompt: { 'id': '1', 'variables': { 'value': 'value' }, 'version': 'version' },
  promptCacheKey: 'prompt-cache-key',
  reasoning: { 'effort': 'none', 'summary': 'auto' },
  serviceTier: 'auto',
  store: false,
  stream: true,
  temperature: 18.0,
  text: { 'format': { 'json_schema': { 'description': 'description', 'name': 'name', 'schema': { 'additionalProperties': true, 'description': 'description', 'enum': ['enum'], 'items': 'items', 'properties': { 'value': 'value' }, 'required': ['required'], 'type': 'type' }, 'strict': false }, 'type': 'text' } },
  toolChoice: 'tool-choice',
  tools: [OpenAiTool()],
  topLogprobs: 22,
  topP: 23.0,
  truncation: 'auto',
  user: 'user',
);
final result = await client.responses.create(body);
print(result);
```

### song
```dart
// Mureka song generation
final body = MurekaMusicGenerationRequest(
  callbackUrl: 'callback-url',
  duration: 2,
  lyrics: 'lyrics',
  model: 'model',
  prompt: 'prompt',
  referenceAudioUrl: 'reference-audio-url',
  tags: ['tags'],
  title: 'title',
);
final result = await client.song.createGenerate(body);
print(result);
```

### sound_generation
```dart
// Generate sound effect
final body = ElevenLabsSoundGenerationRequest(
  durationSeconds: 1.0,
  loop: false,
  modelId: 'eleven_text_to_sound_v2',
  promptInfluence: 4.0,
  text: 'text',
);
final params = <String, dynamic>{
  'output_format': 'output-format',
};
final result = await client.soundGeneration.createSoundGeneration(body, params);
print(result);
```

### systemone
```dart
// TypeSafe AI System One decision
final body = TypeSafeSystemOneRequest(
  model: 'model',
  questions: { 'value': { 'criteria': 'criteria', 'instructions': 'instructions', 'type': 'choice' } },
  state: 'state',
);
final result = await client.systemone.create(body);
print(result);
```

### t2a_v2
```dart
// MiniMax speech synthesis
final body = MinimaxTextToSpeechRequest(
  audioSetting: { 'value': 'value' },
  languageBoost: 'language-boost',
  model: 'speech-2.8-hd',
  outputFormat: 'url',
  pronunciationDict: { 'value': 'value' },
  stream: false,
  streamOptions: { 'exclude_aggregated_audio': true },
  subtitleEnable: false,
  subtitleType: 'sentence',
  text: 'text',
  textNormalizationMode: 'basic',
  timbreWeights: [MinimaxTimbreWeight()],
  voiceModify: { 'intensity': 1, 'pitch': 2, 'sound_effects': 'spacious_echo', 'timbre': 4 },
  voiceSetting: { 'value': 'value' },
);
final result = await client.t2aV2.createT2aV(body);
print(result);
```

### text_to_speech
```dart
// Synthesize speech
final voiceId = '1';
final body = ElevenLabsTextToSpeechRequest(
  applyLanguageTextNormalization: true,
  applyTextNormalization: 'auto',
  audioEffects: { 'background_noise_id': '1', 'distance': 2.0, 'environment_id': '1', 'filter_preset_id': '1', 'pan': 5.0, 'send_level': 6.0 },
  languageCode: 'ok',
  modelId: '1',
  nextRequestIds: ['next-request-ids'],
  nextText: 'next-text',
  previousRequestIds: ['previous-request-ids'],
  previousText: 'previous-text',
  pronunciationDictionaryLocators: [ElevenLabsPronunciationDictionaryLocator()],
  seed: 11,
  text: 'text',
  usePvcAsIvc: true,
  voiceSettings: { 'clone_strength': 1.0, 'similarity_boost': 2.0, 'speed': 3.0, 'stability': 4.0, 'style': 5.0, 'use_speaker_boost': false },
);
final params = <String, dynamic>{
  'output_format': 'output-format',
};
final result = await client.textToSpeech.createTextToSpeech(voiceId, body, params);
print(result);
```

### text_to_image
```dart
// Runway image generation
final body = RunwayTextToImageRequest(
  background: 'transparent',
  backgroundColor: 'backgroundcolor',
  colors: ['colors'],
  contentModeration: { 'value': 'value' },
  edit: true,
  grounding: false,
  maskUri: 'maskuri',
  model: 'model',
  outputCount: 9,
  outputFormat: 'webp',
  preciseEdit: true,
  promptText: 'prompttext',
  quality: 'low',
  ratio: 'ratio',
  referenceImages: [{ 'value': 'value' }],
  seed: 16,
  thinkingLevel: 'minimal',
);
final xRunwayVersion = '2024-11-06';
final result = await client.textToImage.createTextToImage(body, xRunwayVersion);
print(result);
```

### text_to_video
```dart
// Runway text to video
final body = RunwayTextToVideoRequest(
  audio: true,
  bitrate: 'standard',
  cfgScale: 3.0,
  contentModeration: { 'value': 'value' },
  draft: true,
  draftTaskId: '1',
  duration: 7,
  model: 'model',
  negativePrompt: 'negativeprompt',
  outputFormat: 'mp4',
  promptExpansionMode: 'disabled',
  promptText: 'prompttext',
  proresProfile: '422',
  providerSettings: { 'value': 'value' },
  ratio: 'ratio',
  referenceAudio: [{ 'value': 'value' }],
  referenceVideos: [{ 'value': 'value' }],
  references: [{ 'value': 'value' }],
  resolution: '480p',
  seed: 20,
);
final xRunwayVersion = '2024-11-06';
final result = await client.textToVideo.createTextToVideo(body, xRunwayVersion);
print(result);
```

### thread
```dart
// Create thread
final body = OpenAiThreadCreateRequest(
  messages: [OpenAiThreadMessageCreateRequest()],
  metadata: { 'value': 'value' },
  toolResources: 'tool-resources',
);
final result = await client.threads.create(body);
print(result);
```

### tool
```dart
// Fetch a web page
final body = OpenAiDeepSeekWebFetchRequest(
  url: 'https://example.com',
);
final result = await client.tool.createFetch(body);
print(result);
```

### upload
```dart
// Create upload
final body = OpenAiUploadCreateRequest(
  bytes: 1,
  expiresAfter: { 'value': 'value' },
  filename: 'name',
  mimeType: 'mime-type',
  purpose: 'purpose',
);
final result = await client.uploads.create(body);
print(result);
```

### vector_store
```dart
// List vector stores
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.vectorStores.listVectorStore(params);
print(result);
```

### video_generation
```dart
// MiniMax video generation
final body = MinimaxVideoGenerationRequest(
  callbackUrl: 'callback-url',
  duration: 2,
  fastPretreatment: true,
  firstFrameImage: 'first-frame-image',
  lastFrameImage: 'last-frame-image',
  model: 'MiniMax-Hailuo-2.3',
  prompt: 'prompt',
  promptOptimizer: false,
  resolution: '720P',
);
final result = await client.videoGeneration.createVideoGeneration(body);
print(result);
```

### video
```dart
// List videos
final params = <String, dynamic>{
  'limit': 1,
  'order': 'asc',
  'after': 'after',
  'before': 'before',
};
final result = await client.video.list(params);
print(result);
```

### voice
```dart
// Create an instant voice clone
final body = ElevenLabsVoiceAddRequest(
  description: 'description',
  files: ['files'],
  labels: { 'value': 'value' },
  name: 'name',
  removeBackgroundNoise: true,
);
final result = await client.voice.createAdd(body);
print(result);
```

### responses_google
```dart
// Google Gemini list cached contents
final params = <String, dynamic>{
  'pageSize': 1,
  'pageToken': 'token',
};
final result = await client.responsesGoogle.listCachedContent(params);
print(result);
```

### files_google
```dart
// Google Gemini list files
final params = <String, dynamic>{
  'pageSize': 1,
  'pageToken': 'token',
};
final result = await client.filesGoogle.listFile(params);
print(result);
```

### videos_google
```dart
// Google Gemini retrieve video operation (Veo)
final model = 'model';
final operationId = '1';
final result = await client.videosGoogle.retrieveOperation(model, operationId);
print(result);
```

### embeddings_google
```dart
// Google Gemini batch embed contents
final model = 'model';
final body = GoogleBatchEmbedContentsRequest(
  requests: [GoogleEmbedContentRequest()],
);
final result = await client.embeddingsGoogle.createModelBatchEmbedContent(model, body);
print(result);
```

### chat_google
```dart
// Google Gemini count tokens
final model = 'model';
final body = GoogleCountTokensRequest(
  contents: [GoogleContent()],
  generateContentRequest: { 'cachedContent': 'cachedcontent', 'contents': [GoogleContent()], 'continuationToken': 'token', 'generationConfig': { 'audioTranscriptionConfig': { 'value': 'value' }, 'candidateCount': 2, 'enableAffectiveDialog': true, 'enableEnhancedCivicAnswers': false, 'frequencyPenalty': 5.0, 'imageConfig': { 'value': 'value' }, 'logprobs': 7, 'maxOutputTokens': 8, 'mediaResolution': 'MEDIA_RESOLUTION_UNSPECIFIED', 'presencePenalty': 10.0, 'responseFormat': { 'value': 'value' }, 'responseJsonSchema': 'responsejsonschema', 'responseLogprobs': true, 'responseMimeType': 'responsemimetype', 'responseModalities': ['responsemodalities'], 'responseSchema': { 'description': 'description', 'enum': ['enum'], 'format': 'format', 'items': 'items', 'nullable': true, 'properties': { 'value': 'value' }, 'required': ['required'], 'type': 'type' }, 'seed': 17, 'speechConfig': { 'value': 'value' }, 'stopSequences': ['stopsequences'], 'temperature': 20.0, 'thinkingConfig': { 'includeThoughts': true, 'thinkingBudget': 2 }, 'topK': 22, 'topP': 23.0, 'translationConfig': { 'value': 'value' } }, 'labels': { 'value': 'value' }, 'model': 'model', 'safetySettings': [GoogleSafetySetting()], 'serviceTier': 'unspecified', 'store': true, 'systemInstruction': { 'parts': [GooglePart()], 'role': 'role' }, 'toolConfig': { 'functionCallingConfig': { 'allowedFunctionNames': ['name'], 'mode': 'mode' } }, 'tools': [GoogleTool()] },
);
final result = await client.chatGoogle.createModelCountToken(model, body);
print(result);
```

### images_google
```dart
// Google Gemini image generation
final model = 'model';
final body = GeminiImageGenerationRequest(
  instances: [{ 'image': { 'value': 'value' }, 'prompt': 'prompt' }],
  parameters: { 'aspectRatio': 'aspectratio', 'personGeneration': 'persongeneration', 'sampleCount': 3 },
);
final result = await client.imagesGoogle.createModelPredict(model, body);
print(result);
```

### audio_stability_ai
```dart
// Stability AI text-to-audio (music and sound effects)
final body = StabilityAudioRequest(
  cfgScale: 1.0,
  duration: 2.0,
  model: 'stable-audio-2',
  outputFormat: 'mp3',
  prompt: 'prompt',
  seed: 6,
  steps: 7,
);
final result = await client.audioStabilityAi.createTextToAudio(body);
print(result);
```

### images_stability_ai
```dart
// Stability AI image generation
final mode = 'mode';
final body = StabilityImageGenerationRequest(
  aspectRatio: '21:9',
  cfgScale: 2.0,
  image: 'image',
  mode: 'text-to-image',
  model: 'sd3.5-large',
  negativePrompt: 'negative-prompt',
  outputFormat: 'png',
  prompt: 'prompt',
  seed: 9,
  strength: 10.0,
  stylePreset: 'style-preset',
);
final accept = 'application/json';
final result = await client.imagesStabilityAi.createGenerate(mode, body, accept);
print(result);
```

### videos_volcengine
```dart
// Volcengine Ark content generation task
final body = VolcengineContentGenerationTaskCreateRequest(
  callbackUrl: 'https://example.com',
  cameraFixed: false,
  content: [VolcengineContentPart()],
  draft: false,
  duration: 5,
  executionExpiresAfter: 6,
  frames: 7,
  generateAudio: false,
  model: 'model',
  omniReferenceTaskType: 'auto',
  outputFormat: 'mp4',
  priority: 12,
  ratio: '16:9',
  resolution: '480p',
  returnLastFrame: true,
  safetyIdentifier: 'safety-identifier',
  seed: 17,
  serviceTier: 'default',
  tools: [ArkWebSearchTool()],
  watermark: false,
);
final result = await client.videosVolcengine.createApiV3ContentsGenerationsTask(body);
print(result);
```

### images_volcengine
```dart
// Volcengine Ark image generation
final body = VolcengineImageGenerationRequest(
  background: 'transparent',
  image: 'image',
  layerDecomposition: true,
  model: 'model',
  optimizePromptOptions: { 'mode': 'standard' },
  outputFormat: 'png',
  prompt: 'prompt',
  responseFormat: 'url',
  sequentialImageGeneration: 'auto',
  sequentialImageGenerationOptions: { 'max_images': 1 },
  size: 'size',
  stream: false,
  tools: [ArkWebSearchTool()],
  watermark: false,
);
final result = await client.imagesVolcengine.createApiV3ImagesGeneration(body);
print(result);
```

### images_xai
```dart
// xAI Grok Imagine image edit
final body = XaiImageEditRequest(
  aspectRatio: '1:1',
  deferred_: false,
  image: { 'file_id': '1', 'url': 'url' },
  images: [XaiImageUrl()],
  model: 'model',
  n: 6,
  output: { 'value': 'value' },
  prompt: 'prompt',
  resolution: '1k',
  responseFormat: 'url',
  storageOptions: { 'value': 'value' },
  user: 'user',
);
final result = await client.imagesXai.createV1ImagesEdit(body);
print(result);
```

### videos_xai
```dart
// xAI Grok Imagine video edit
final body = XaiVideoEditRequest(
  model: 'model',
  output: { 'value': 'value' },
  prompt: 'prompt',
  storageOptions: { 'value': 'value' },
  user: 'user',
  video: { 'file_id': '1', 'url': 'url' },
);
final result = await client.videosXai.createV1VideosEdit(body);
print(result);
```

## Error Handling

```dart
try {
  final result = await client.recharge.listBalance();
  print(result);
} catch (e) {
  print('Error: $e');
}
```

## Publishing

This SDK includes cross-platform publish scripts in `bin/`:
- `bin/publish-core.mjs`
- `bin/publish.sh`
- `bin/publish.ps1`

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

> Ensure `dart pub publish --dry-run` passes before release publish.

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
