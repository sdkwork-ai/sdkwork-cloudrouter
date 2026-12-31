# cloudrouter-open-sdk

SDKWork Cloud Router OpenAI-compatible gateway SDK.

This directory is the SDK family workspace for one OpenAPI surface. Language SDKs live under this family root instead of directly under `sdks/`.

## Workspace Layout

- Authority contract: `openapi/cloudrouter-open-sdk.openapi.json`
- Derived sdkgen contract: `openapi/cloudrouter-open-sdk.sdkgen.json` (generator input for recursive OpenAI-compatible schemas)
- SDK generation input: `openapi/cloudrouter-open-sdk.sdkgen.json` derived from the authority contract
- Assembly snapshot: `sdk-manifest.json`
- TypeScript workspace: `cloudrouter-open-sdk-typescript`
- TypeScript generated output: `cloudrouter-open-sdk-typescript/generated/server-openapi`
- Other generated outputs: `<family>-<language>/generated/server-openapi`
- Family generator: `bin/generate-sdk.mjs`
- Family verifier: `bin/verify-sdk.mjs`

## Official Languages

- `typescript`
- `flutter`
- `rust`
- `java`
- `csharp`
- `swift`
- `kotlin`
- `go`
- `python`

## TypeScript

The materialized TypeScript package is `@sdkwork/cloudrouter-open-sdk` and lives under `cloudrouter-open-sdk-typescript/generated/server-openapi`. The `cloudrouter-open-sdk-typescript` directory is the language workspace boundary.

TypeScript is the workspace dependency consumed by the portal. Other languages are generated under their own language workspace and use `generated/server-openapi` as the generator-owned transport boundary.

Regenerate this SDK family from the project root:

```bash
node ./sdks/cloudrouter-open-sdk/bin/generate-sdk.mjs
```

Regenerate selected languages:

```bash
node ./sdks/cloudrouter-open-sdk/bin/generate-sdk.mjs --language typescript --language flutter
```

Verify this SDK family from the project root:

```bash
node ./sdks/cloudrouter-open-sdk/bin/verify-sdk.mjs
```

<!-- sdkwork:sdk-docs:start -->
<!-- sdkwork-docs:hash=b8aa618c46d0dab2867b1ab2acbe50f13989fe9305173c650152b00df108a508 template=1 -->
## SDK Capability Reference (Generated)

> Generated from `sdk-manifest.json`, `specs/component.spec.json`, and the family OpenAPI contract by `sdkwork-specs/tools/sync-sdk-docs.mjs`. Do not edit this block by hand; run the sync command after regenerating the SDK.

### Contract

| Fact | Value |
| --- | --- |
| Title | SDKWork Cloud Router OpenAI-compatible gateway SDK |
| SDK family | `cloudrouter-open-sdk` |
| SDK owner | `sdkwork-cloudrouter` |
| API authority | `sdkwork-cloudrouter.ai` |
| Surface | `open-api` |
| API prefix | `/v1` |
| Protocol | `http-openapi` |
| Auth | api-key-or-dual-token |
| Primary client | `SdkworkAiClient` |
| License | `AGPL-3.0-or-later` |

### Resource Operations

| Resource | Action | HTTP | Auth | Call path | Summary |
| --- | --- | --- | --- | --- | --- |
| `Files/anthropic` | `anthropicListFiles` | `GET /anthropic/v1/files` | api-key-or-dual-token | `Files/anthropic.anthropicListFiles` | Anthropic list files |
| `Files/anthropic` | `anthropicUploadFile` | `POST /anthropic/v1/files` | api-key-or-dual-token | `Files/anthropic.anthropicUploadFile` | Anthropic upload file |
| `Files/anthropic` | `anthropicRetrieveFile` | `GET /anthropic/v1/files/{file_id}` | api-key-or-dual-token | `Files/anthropic.anthropicRetrieveFile` | Anthropic retrieve file |
| `Files/anthropic` | `anthropicDeleteFile` | `DELETE /anthropic/v1/files/{file_id}` | api-key-or-dual-token | `Files/anthropic.anthropicDeleteFile` | Anthropic delete file |
| `Files/anthropic` | `anthropicRetrieveFileContent` | `GET /anthropic/v1/files/{file_id}/content` | api-key-or-dual-token | `Files/anthropic.anthropicRetrieveFileContent` | Anthropic retrieve file content |
| `Videos/zhipu` | `zhipuRetrieveVideoGeneration` | `GET /api/paas/v4/async-result/{task_id}` | api-key-or-dual-token | `Videos/zhipu.zhipuRetrieveVideoGeneration` | Zhipu retrieve video generation task |
| `Images/zhipu` | `zhipuCreateImageGeneration` | `POST /api/paas/v4/images/generations` | api-key-or-dual-token | `Images/zhipu.zhipuCreateImageGeneration` | Zhipu CogView image generation |
| `Videos/zhipu` | `zhipuCreateVideoGeneration` | `POST /api/paas/v4/videos/generations` | api-key-or-dual-token | `Videos/zhipu.zhipuCreateVideoGeneration` | Zhipu CogVideoX video generation |
| `Audio/alibaba` | `alibabaCreateSpeech` | `POST /api/v1/services/aigc/multimodal-generation/generation` | api-key-or-dual-token | `Audio/alibaba.alibabaCreateSpeech` | Alibaba Qwen TTS speech synthesis |
| `Images/alibaba` | `alibabaCreateImageGeneration` | `POST /api/v1/services/aigc/text2image/image-synthesis` | api-key-or-dual-token | `Images/alibaba.alibabaCreateImageGeneration` | Alibaba Wanx image generation |
| `Videos/alibaba` | `alibabaCreateVideoGeneration` | `POST /api/v1/services/aigc/video-generation/video-synthesis` | api-key-or-dual-token | `Videos/alibaba.alibabaCreateVideoGeneration` | Alibaba Wan and HappyWan video generation |
| `Videos/alibaba` | `alibabaRetrieveVideoGenerationTask` | `GET /api/v1/tasks/{task_id}` | api-key-or-dual-token | `Videos/alibaba.alibabaRetrieveVideoGenerationTask` | Alibaba Wan retrieve video generation task |
| `Audio/volcengine` | `volcengineCreateSpeech` | `POST /api/v3/audio/speech` | api-key-or-dual-token | `Audio/volcengine.volcengineCreateSpeech` | Volcengine create speech |
| `Audio/bytedance` | `bytedanceCreateSpeech` | `POST /api/v3/tts/unidirectional` | api-key-or-dual-token | `Audio/bytedance.bytedanceCreateSpeech` | ByteDance Seed TTS speech synthesis |
| `Videos/bytedance` | `bytedanceCreateVideoGeneration` | `POST /bytedance/api/v3/contents/generations/tasks` | api-key-or-dual-token | `Videos/bytedance.bytedanceCreateVideoGeneration` | ByteDance Seedance video generation |
| `Videos/bytedance` | `bytedanceRetrieveVideoGeneration` | `GET /bytedance/api/v3/contents/generations/tasks/{task_id}` | api-key-or-dual-token | `Videos/bytedance.bytedanceRetrieveVideoGeneration` | ByteDance retrieve video generation task |
| `Images/bytedance` | `bytedanceCreateImageGeneration` | `POST /bytedance/api/v3/images/generations` | api-key-or-dual-token | `Images/bytedance.bytedanceCreateImageGeneration` | ByteDance Seedream image generation |
| `Videos/luma_ai` | `lumaCreateVideoGeneration` | `POST /dream-machine/v1/generations/video` | api-key-or-dual-token | `Videos/luma_ai.lumaCreateVideoGeneration` | Luma Dream Machine video generation |
| `Videos/luma_ai` | `lumaRetrieveVideoGeneration` | `GET /dream-machine/v1/generations/{generation_id}` | api-key-or-dual-token | `Videos/luma_ai.lumaRetrieveVideoGeneration` | Luma retrieve video generation |
| `Videos/vidu` | `viduCreateImageToVideo` | `POST /ent/v2/img2video` | api-key-or-dual-token | `Videos/vidu.viduCreateImageToVideo` | Vidu image to video |
| `Images/vidu` | `viduCreateReferenceToImage` | `POST /ent/v2/reference2image` | api-key-or-dual-token | `Images/vidu.viduCreateReferenceToImage` | Vidu reference to image |
| `Videos/vidu` | `viduCreateReferenceToVideo` | `POST /ent/v2/reference2video` | api-key-or-dual-token | `Videos/vidu.viduCreateReferenceToVideo` | Vidu reference to video |
| `Videos/vidu` | `viduCreateStartEndToVideo` | `POST /ent/v2/start-end2video` | api-key-or-dual-token | `Videos/vidu.viduCreateStartEndToVideo` | Vidu start-end to video |
| `Videos/vidu` | `viduGetTaskCreations` | `GET /ent/v2/tasks/{task_id}/creations` | api-key-or-dual-token | `Videos/vidu.viduGetTaskCreations` | Vidu get task creations |
| `Videos/vidu` | `viduCreateTemplate` | `POST /ent/v2/template` | api-key-or-dual-token | `Videos/vidu.viduCreateTemplate` | Vidu create template video |
| `Audio/vidu` | `viduCreateTextToAudio` | `POST /ent/v2/text2audio` | api-key-or-dual-token | `Audio/vidu.viduCreateTextToAudio` | Vidu text to audio |
| `Videos/vidu` | `viduCreateTextToVideo` | `POST /ent/v2/text2video` | api-key-or-dual-token | `Videos/vidu.viduCreateTextToVideo` | Vidu text to video |
| `Audio/vidu` | `viduCreateTimingToAudio` | `POST /ent/v2/timing2audio` | api-key-or-dual-token | `Audio/vidu.viduCreateTimingToAudio` | Vidu timing to audio |
| `Videos/jimeng` | `jimengRetrieveVideoGeneration` | `GET /jimeng/v1/tasks/{task_id}` | api-key-or-dual-token | `Videos/jimeng.jimengRetrieveVideoGeneration` | Jimeng retrieve video generation task |
| `Videos/jimeng` | `jimengCreateVideoGeneration` | `POST /jimeng/v1/videos/generations` | api-key-or-dual-token | `Videos/jimeng.jimengCreateVideoGeneration` | Jimeng video generation |
| `Images/kling` | `klingCreateImageGeneration` | `POST /kling/v1/images/generations` | api-key-or-dual-token | `Images/kling.klingCreateImageGeneration` | Kling image generation |
| `Images/minimax` | `minimaxCreateImageGeneration` | `POST /minimax/v1/image_generation` | api-key-or-dual-token | `Images/minimax.minimaxCreateImageGeneration` | MiniMax image generation |
| `Videos/kling` | `klingCreateMotionControl` | `POST /motion-control/kling-2.6` | api-key-or-dual-token | `Videos/kling.klingCreateMotionControl` | Kling create motion control video |
| `Videos/pixverse` | `pixverseRetrieveVideoGeneration` | `GET /openapi/v2/video/result/{video_id}` | api-key-or-dual-token | `Videos/pixverse.pixverseRetrieveVideoGeneration` | PixVerse retrieve video generation |
| `Videos/pixverse` | `pixverseCreateVideoGeneration` | `POST /openapi/v2/video/text/generate` | api-key-or-dual-token | `Videos/pixverse.pixverseCreateVideoGeneration` | PixVerse text to video generation |
| `Images/runway` | `runwayRetrieveImageTask` | `GET /runway/v1/tasks/{task_id}` | api-key-or-dual-token | `Images/runway.runwayRetrieveImageTask` | Runway retrieve task |
| `Assistants` | `listAssistants` | `GET /v1/assistants` | api-key-or-dual-token | `Assistants.listAssistants` | List assistants |
| `Assistants` | `createAssistant` | `POST /v1/assistants` | api-key-or-dual-token | `Assistants.createAssistant` | Create assistant |
| `Assistants` | `retrieveAssistant` | `GET /v1/assistants/{assistant_id}` | api-key-or-dual-token | `Assistants.retrieveAssistant` | Retrieve assistant |
| `Assistants` | `modifyAssistant` | `POST /v1/assistants/{assistant_id}` | api-key-or-dual-token | `Assistants.modifyAssistant` | Modify assistant |
| `Assistants` | `deleteAssistant` | `DELETE /v1/assistants/{assistant_id}` | api-key-or-dual-token | `Assistants.deleteAssistant` | Delete assistant |
| `Audio` | `createSpeech` | `POST /v1/audio/speech` | api-key-or-dual-token | `Audio.createSpeech` | Create speech |
| `Audio/kling` | `klingCreateTextToAudio` | `POST /v1/audio/text-to-audio` | api-key-or-dual-token | `Audio/kling.klingCreateTextToAudio` | Kling text to audio |
| `Audio/kling` | `klingRetrieveTextToAudio` | `GET /v1/audio/text-to-audio/{task_id}` | api-key-or-dual-token | `Audio/kling.klingRetrieveTextToAudio` | Kling retrieve text to audio task |
| `Audio` | `createTranscription` | `POST /v1/audio/transcriptions` | api-key-or-dual-token | `Audio.createTranscription` | Create transcription |
| `Audio` | `createTranslation` | `POST /v1/audio/translations` | api-key-or-dual-token | `Audio.createTranslation` | Create translation |
| `Audio/kling` | `klingCreateVideoToAudio` | `POST /v1/audio/video-to-audio` | api-key-or-dual-token | `Audio/kling.klingCreateVideoToAudio` | Kling video to audio |
| `Audio` | `listVoiceConsents` | `GET /v1/audio/voice_consents` | api-key-or-dual-token | `Audio.listVoiceConsents` | List voice consents |
| `Audio` | `createVoiceConsent` | `POST /v1/audio/voice_consents` | api-key-or-dual-token | `Audio.createVoiceConsent` | Create voice consent |
| `Audio` | `retrieveVoiceConsent` | `GET /v1/audio/voice_consents/{consent_id}` | api-key-or-dual-token | `Audio.retrieveVoiceConsent` | Retrieve voice consent |
| `Audio` | `updateVoiceConsent` | `POST /v1/audio/voice_consents/{consent_id}` | api-key-or-dual-token | `Audio.updateVoiceConsent` | Update voice consent |
| `Audio` | `deleteVoiceConsent` | `DELETE /v1/audio/voice_consents/{consent_id}` | api-key-or-dual-token | `Audio.deleteVoiceConsent` | Delete voice consent |
| `Audio` | `listVoices` | `GET /v1/audio/voices` | api-key-or-dual-token | `Audio.listVoices` | List voices |
| `Audio` | `createVoice` | `POST /v1/audio/voices` | api-key-or-dual-token | `Audio.createVoice` | Create voice |
| `Audio` | `retrieveVoice` | `GET /v1/audio/voices/{voice_id}` | api-key-or-dual-token | `Audio.retrieveVoice` | Retrieve voice |
| `Batches` | `listBatches` | `GET /v1/batches` | api-key-or-dual-token | `Batches.listBatches` | List batches |
| `Batches` | `createBatch` | `POST /v1/batches` | api-key-or-dual-token | `Batches.createBatch` | Create batch |
| `Batches` | `retrieveBatch` | `GET /v1/batches/{batch_id}` | api-key-or-dual-token | `Batches.retrieveBatch` | Retrieve batch |
| `Batches` | `cancelBatch` | `POST /v1/batches/{batch_id}/cancel` | api-key-or-dual-token | `Batches.cancelBatch` | Cancel batch |
| `Chat` | `listChatCompletions` | `GET /v1/chat/completions` | api-key-or-dual-token | `Chat.listChatCompletions` | List stored chat completions |
| `Chat` | `createChatCompletion` | `POST /v1/chat/completions` | api-key-or-dual-token | `Chat.createChatCompletion` | Create chat completion |
| `Chat` | `retrieveChatCompletion` | `GET /v1/chat/completions/{completion_id}` | api-key-or-dual-token | `Chat.retrieveChatCompletion` | Retrieve stored chat completion |
| `Chat` | `modifyChatCompletion` | `POST /v1/chat/completions/{completion_id}` | api-key-or-dual-token | `Chat.modifyChatCompletion` | Modify stored chat completion |
| `Chat` | `deleteChatCompletion` | `DELETE /v1/chat/completions/{completion_id}` | api-key-or-dual-token | `Chat.deleteChatCompletion` | Delete stored chat completion |
| `Chat` | `listChatCompletionMessages` | `GET /v1/chat/completions/{completion_id}/messages` | api-key-or-dual-token | `Chat.listChatCompletionMessages` | List stored chat completion messages |
| `Completions` | `createCompletion` | `POST /v1/completions` | api-key-or-dual-token | `Completions.createCompletion` | Create completion |
| `Containers` | `listContainers` | `GET /v1/containers` | api-key-or-dual-token | `Containers.listContainers` | List containers |
| `Containers` | `createContainer` | `POST /v1/containers` | api-key-or-dual-token | `Containers.createContainer` | Create container |
| `Containers` | `retrieveContainer` | `GET /v1/containers/{container_id}` | api-key-or-dual-token | `Containers.retrieveContainer` | Retrieve container |
| `Containers` | `deleteContainer` | `DELETE /v1/containers/{container_id}` | api-key-or-dual-token | `Containers.deleteContainer` | Delete container |
| `Containers` | `listContainerFiles` | `GET /v1/containers/{container_id}/files` | api-key-or-dual-token | `Containers.listContainerFiles` | List container files |
| `Containers` | `createContainerFile` | `POST /v1/containers/{container_id}/files` | api-key-or-dual-token | `Containers.createContainerFile` | Create container file |
| `Containers` | `retrieveContainerFile` | `GET /v1/containers/{container_id}/files/{file_id}` | api-key-or-dual-token | `Containers.retrieveContainerFile` | Retrieve container file |
| `Containers` | `deleteContainerFile` | `DELETE /v1/containers/{container_id}/files/{file_id}` | api-key-or-dual-token | `Containers.deleteContainerFile` | Delete container file |
| `Containers` | `retrieveContainerFileContent` | `GET /v1/containers/{container_id}/files/{file_id}/content` | api-key-or-dual-token | `Containers.retrieveContainerFileContent` | Retrieve container file content |
| `Conversations` | `listConversations` | `GET /v1/conversations` | api-key-or-dual-token | `Conversations.listConversations` | List conversations |
| `Conversations` | `createConversation` | `POST /v1/conversations` | api-key-or-dual-token | `Conversations.createConversation` | Create conversation |
| `Conversations` | `retrieveConversation` | `GET /v1/conversations/{conversation_id}` | api-key-or-dual-token | `Conversations.retrieveConversation` | Retrieve conversation |
| `Conversations` | `modifyConversation` | `POST /v1/conversations/{conversation_id}` | api-key-or-dual-token | `Conversations.modifyConversation` | Modify conversation |
| `Conversations` | `deleteConversation` | `DELETE /v1/conversations/{conversation_id}` | api-key-or-dual-token | `Conversations.deleteConversation` | Delete conversation |
| `Conversations` | `listConversationItems` | `GET /v1/conversations/{conversation_id}/items` | api-key-or-dual-token | `Conversations.listConversationItems` | List conversation items |
| `Conversations` | `createConversationItem` | `POST /v1/conversations/{conversation_id}/items` | api-key-or-dual-token | `Conversations.createConversationItem` | Create conversation item |
| `Conversations` | `retrieveConversationItem` | `GET /v1/conversations/{conversation_id}/items/{item_id}` | api-key-or-dual-token | `Conversations.retrieveConversationItem` | Retrieve conversation item |
| `Conversations` | `deleteConversationItem` | `DELETE /v1/conversations/{conversation_id}/items/{item_id}` | api-key-or-dual-token | `Conversations.deleteConversationItem` | Delete conversation item |
| `Embeddings` | `createEmbedding` | `POST /v1/embeddings` | api-key-or-dual-token | `Embeddings.createEmbedding` | Create embeddings |
| `Files` | `listFiles` | `GET /v1/files` | api-key-or-dual-token | `Files.listFiles` | List files |
| `Files` | `uploadFile` | `POST /v1/files` | api-key-or-dual-token | `Files.uploadFile` | Upload file |
| `Videos/minimax` | `minimaxRetrieveVideoFile` | `GET /v1/files/retrieve` | api-key-or-dual-token | `Videos/minimax.minimaxRetrieveVideoFile` | MiniMax retrieve video file |
| `Files` | `retrieveFile` | `GET /v1/files/{file_id}` | api-key-or-dual-token | `Files.retrieveFile` | Retrieve file |
| `Files` | `deleteFile` | `DELETE /v1/files/{file_id}` | api-key-or-dual-token | `Files.deleteFile` | Delete file |
| `Files` | `retrieveFileContent` | `GET /v1/files/{file_id}/content` | api-key-or-dual-token | `Files.retrieveFileContent` | Retrieve file content |
| `Videos/black_forest_labs` | `blackForestLabsCreateVideo` | `POST /v1/flux-3-video` | api-key-or-dual-token | `Videos/black_forest_labs.blackForestLabsCreateVideo` | Black Forest Labs FLUX 3 video generation |
| `Images/black_forest_labs` | `blackForestLabsCreateImage` | `POST /v1/flux-{model}` | api-key-or-dual-token | `Images/black_forest_labs.blackForestLabsCreateImage` | Black Forest Labs FLUX image generation |
| `Images/black_forest_labs` | `blackForestLabsRetrieveImageTask` | `GET /v1/get_result` | api-key-or-dual-token | `Images/black_forest_labs.blackForestLabsRetrieveImageTask` | Black Forest Labs retrieve generation result |
| `Videos/runway` | `runwayCreateImageToVideo` | `POST /v1/image_to_video` | api-key-or-dual-token | `Videos/runway.runwayCreateImageToVideo` | Runway image to video |
| `Images` | `createImageEdit` | `POST /v1/images/edits` | api-key-or-dual-token | `Images.createImageEdit` | Create image edit |
| `Images` | `createImage` | `POST /v1/images/generations` | api-key-or-dual-token | `Images.createImage` | Create image |
| `Images/kling` | `klingRetrieveImageGeneration` | `GET /v1/images/generations/{task_id}` | api-key-or-dual-token | `Images/kling.klingRetrieveImageGeneration` | Kling retrieve image generation task |
| `Images` | `createImageVariation` | `POST /v1/images/variations` | api-key-or-dual-token | `Images.createImageVariation` | Create image variation |
| `Images/xai` | `xaiRetrieveImageGeneration` | `GET /v1/images/{request_id}` | api-key-or-dual-token | `Images/xai.xaiRetrieveImageGeneration` | xAI Grok Imagine retrieve deferred image |
| `Chat/anthropic` | `anthropicCreateMessage` | `POST /v1/messages` | api-key-or-dual-token | `Chat/anthropic.anthropicCreateMessage` | Anthropic Claude message |
| `Batches/anthropic` | `anthropicListMessageBatches` | `GET /v1/messages/batches` | api-key-or-dual-token | `Batches/anthropic.anthropicListMessageBatches` | Anthropic list message batches |
| `Batches/anthropic` | `anthropicCreateMessageBatch` | `POST /v1/messages/batches` | api-key-or-dual-token | `Batches/anthropic.anthropicCreateMessageBatch` | Anthropic create message batch |
| `Batches/anthropic` | `anthropicRetrieveMessageBatch` | `GET /v1/messages/batches/{batch_id}` | api-key-or-dual-token | `Batches/anthropic.anthropicRetrieveMessageBatch` | Anthropic retrieve message batch |
| `Batches/anthropic` | `anthropicCancelMessageBatch` | `POST /v1/messages/batches/{batch_id}/cancel` | api-key-or-dual-token | `Batches/anthropic.anthropicCancelMessageBatch` | Anthropic cancel message batch |
| `Chat/anthropic` | `anthropicCountMessageTokens` | `POST /v1/messages/count_tokens` | api-key-or-dual-token | `Chat/anthropic.anthropicCountMessageTokens` | Anthropic count message tokens |
| `Models` | `listModels` | `GET /v1/models` | api-key-or-dual-token | `Models.listModels` | List models |
| `Models` | `retrieveModel` | `GET /v1/models/{model}` | api-key-or-dual-token | `Models.retrieveModel` | Retrieve model |
| `Models` | `listModelGroups` | `GET /v1/models/{model}/groups` | api-key-or-dual-token | `Models.listModelGroups` | List model account groups |
| `Moderations` | `createModeration` | `POST /v1/moderations` | api-key-or-dual-token | `Moderations.createModeration` | Create moderation |
| `Music/elevenlabs` | `elevenlabsCreateMusicGeneration` | `POST /v1/music` | api-key-or-dual-token | `Music/elevenlabs.elevenlabsCreateMusicGeneration` | ElevenLabs music generation |
| `Music/suno` | `sunoCreateMusicGeneration` | `POST /v1/music/generations` | api-key-or-dual-token | `Music/suno.sunoCreateMusicGeneration` | Suno music generation |
| `Music/suno` | `sunoRetrieveMusicGeneration` | `GET /v1/music/generations/{task_id}` | api-key-or-dual-token | `Music/suno.sunoRetrieveMusicGeneration` | Suno retrieve music generation |
| `Music/minimax` | `minimaxCreateMusicGeneration` | `POST /v1/music_generation` | api-key-or-dual-token | `Music/minimax.minimaxCreateMusicGeneration` | Minimax create music generation |
| `Videos/minimax` | `minimaxRetrieveVideoGeneration` | `GET /v1/query/video_generation` | api-key-or-dual-token | `Videos/minimax.minimaxRetrieveVideoGeneration` | MiniMax retrieve video generation task |
| `Realtime` | `createRealtimeCall` | `POST /v1/realtime/calls` | api-key-or-dual-token | `Realtime.createRealtimeCall` | Create realtime call |
| `Realtime` | `acceptRealtimeCall` | `POST /v1/realtime/calls/{call_id}/accept` | api-key-or-dual-token | `Realtime.acceptRealtimeCall` | Accept realtime call |
| `Realtime` | `hangupRealtimeCall` | `POST /v1/realtime/calls/{call_id}/hangup` | api-key-or-dual-token | `Realtime.hangupRealtimeCall` | Hang up realtime call |
| `Realtime` | `referRealtimeCall` | `POST /v1/realtime/calls/{call_id}/refer` | api-key-or-dual-token | `Realtime.referRealtimeCall` | Refer realtime call |
| `Realtime` | `rejectRealtimeCall` | `POST /v1/realtime/calls/{call_id}/reject` | api-key-or-dual-token | `Realtime.rejectRealtimeCall` | Reject realtime call |
| `Realtime` | `createRealtimeClientSecret` | `POST /v1/realtime/client_secrets` | api-key-or-dual-token | `Realtime.createRealtimeClientSecret` | Create realtime client secret |
| `Realtime` | `createRealtimeSession` | `POST /v1/realtime/sessions` | api-key-or-dual-token | `Realtime.createRealtimeSession` | Create realtime session |
| `Realtime` | `createRealtimeTranscriptionSession` | `POST /v1/realtime/transcription_sessions` | api-key-or-dual-token | `Realtime.createRealtimeTranscriptionSession` | Create realtime transcription session |
| `Realtime` | `createRealtimeTranslationSession` | `POST /v1/realtime/translations` | api-key-or-dual-token | `Realtime.createRealtimeTranslationSession` | Create realtime translation session |
| `Recharge` | `rechargeRetrieveBalance` | `GET /v1/recharge/balance` | api-key-or-dual-token | `Recharge.rechargeRetrieveBalance` | Relay recharge balance |
| `Recharge` | `rechargeRedeemCoupon` | `POST /v1/recharge/coupons/redeem` | api-key-or-dual-token | `Recharge.rechargeRedeemCoupon` | Redeem a relay coupon code |
| `Recharge` | `rechargeListOptions` | `GET /v1/recharge/options` | api-key-or-dual-token | `Recharge.rechargeListOptions` | Relay recharge options |
| `Recharge` | `rechargeCreateOrder` | `POST /v1/recharge/orders` | api-key-or-dual-token | `Recharge.rechargeCreateOrder` | Create a relay recharge order |
| `Recharge` | `rechargeRetrieveOrder` | `GET /v1/recharge/orders/{order_id}` | api-key-or-dual-token | `Recharge.rechargeRetrieveOrder` | Retrieve a relay recharge order |
| `Recharge` | `rechargeCreateSubscriptionOrder` | `POST /v1/recharge/subscriptions/orders` | api-key-or-dual-token | `Recharge.rechargeCreateSubscriptionOrder` | Create a relay subscription order |
| `Recharge` | `rechargeRetrieveSubscriptionOrder` | `GET /v1/recharge/subscriptions/orders/{order_id}` | api-key-or-dual-token | `Recharge.rechargeRetrieveSubscriptionOrder` | Retrieve a relay subscription order |
| `Recharge` | `rechargeListSubscriptionPlans` | `GET /v1/recharge/subscriptions/plans` | api-key-or-dual-token | `Recharge.rechargeListSubscriptionPlans` | List relay subscription plans |
| `Responses` | `createResponse` | `POST /v1/responses` | api-key-or-dual-token | `Responses.createResponse` | Create response |
| `Responses` | `compactResponse` | `POST /v1/responses/compact` | api-key-or-dual-token | `Responses.compactResponse` | Compact response |
| `Responses` | `countResponseInputTokens` | `POST /v1/responses/input_tokens` | api-key-or-dual-token | `Responses.countResponseInputTokens` | Count response input tokens |
| `Responses` | `retrieveResponse` | `GET /v1/responses/{response_id}` | api-key-or-dual-token | `Responses.retrieveResponse` | Retrieve response |
| `Responses` | `deleteResponse` | `DELETE /v1/responses/{response_id}` | api-key-or-dual-token | `Responses.deleteResponse` | Delete response |
| `Responses` | `cancelResponse` | `POST /v1/responses/{response_id}/cancel` | api-key-or-dual-token | `Responses.cancelResponse` | Cancel response |
| `Responses` | `listResponseInputItems` | `GET /v1/responses/{response_id}/input_items` | api-key-or-dual-token | `Responses.listResponseInputItems` | List response input items |
| `Music/mureka` | `murekaCreateMusicGeneration` | `POST /v1/song/generate` | api-key-or-dual-token | `Music/mureka.murekaCreateMusicGeneration` | Mureka song generation |
| `Music/mureka` | `murekaRetrieveMusicGeneration` | `GET /v1/song/query/{task_id}` | api-key-or-dual-token | `Music/mureka.murekaRetrieveMusicGeneration` | Mureka retrieve song generation |
| `Audio/elevenlabs` | `elevenlabsCreateSoundGeneration` | `POST /v1/sound-generation` | api-key-or-dual-token | `Audio/elevenlabs.elevenlabsCreateSoundGeneration` | Generate sound effect |
| `Chat/typesafe` | `typesafeCreateSystemOneDecision` | `POST /v1/systemone` | api-key-or-dual-token | `Chat/typesafe.typesafeCreateSystemOneDecision` | TypeSafe AI System One decision |
| `Audio/minimax` | `minimaxCreateSpeech` | `POST /v1/t2a_v2` | api-key-or-dual-token | `Audio/minimax.minimaxCreateSpeech` | MiniMax speech synthesis |
| `Audio/elevenlabs` | `elevenlabsCreateTextToSpeech` | `POST /v1/text-to-speech/{voice_id}` | api-key-or-dual-token | `Audio/elevenlabs.elevenlabsCreateTextToSpeech` | Synthesize speech |
| `Images/runway` | `runwayCreateImage` | `POST /v1/text_to_image` | api-key-or-dual-token | `Images/runway.runwayCreateImage` | Runway image generation |
| `Videos/runway` | `runwayCreateTextToVideo` | `POST /v1/text_to_video` | api-key-or-dual-token | `Videos/runway.runwayCreateTextToVideo` | Runway text to video |
| `Assistants` | `createThread` | `POST /v1/threads` | api-key-or-dual-token | `Assistants.createThread` | Create thread |
| `Assistants` | `createThreadAndRun` | `POST /v1/threads/runs` | api-key-or-dual-token | `Assistants.createThreadAndRun` | Create thread and run |
| `Assistants` | `retrieveThread` | `GET /v1/threads/{thread_id}` | api-key-or-dual-token | `Assistants.retrieveThread` | Retrieve thread |
| `Assistants` | `modifyThread` | `POST /v1/threads/{thread_id}` | api-key-or-dual-token | `Assistants.modifyThread` | Modify thread |
| `Assistants` | `deleteThread` | `DELETE /v1/threads/{thread_id}` | api-key-or-dual-token | `Assistants.deleteThread` | Delete thread |
| `Assistants` | `listMessages` | `GET /v1/threads/{thread_id}/messages` | api-key-or-dual-token | `Assistants.listMessages` | List thread messages |
| `Assistants` | `createMessage` | `POST /v1/threads/{thread_id}/messages` | api-key-or-dual-token | `Assistants.createMessage` | Create thread message |
| `Assistants` | `retrieveMessage` | `GET /v1/threads/{thread_id}/messages/{message_id}` | api-key-or-dual-token | `Assistants.retrieveMessage` | Retrieve thread message |
| `Assistants` | `modifyMessage` | `POST /v1/threads/{thread_id}/messages/{message_id}` | api-key-or-dual-token | `Assistants.modifyMessage` | Modify thread message |
| `Assistants` | `deleteMessage` | `DELETE /v1/threads/{thread_id}/messages/{message_id}` | api-key-or-dual-token | `Assistants.deleteMessage` | Delete thread message |
| `Assistants` | `listRuns` | `GET /v1/threads/{thread_id}/runs` | api-key-or-dual-token | `Assistants.listRuns` | List thread runs |
| `Assistants` | `createRun` | `POST /v1/threads/{thread_id}/runs` | api-key-or-dual-token | `Assistants.createRun` | Create thread run |
| `Assistants` | `retrieveRun` | `GET /v1/threads/{thread_id}/runs/{run_id}` | api-key-or-dual-token | `Assistants.retrieveRun` | Retrieve thread run |
| `Assistants` | `modifyRun` | `POST /v1/threads/{thread_id}/runs/{run_id}` | api-key-or-dual-token | `Assistants.modifyRun` | Modify thread run |
| `Assistants` | `cancelRun` | `POST /v1/threads/{thread_id}/runs/{run_id}/cancel` | api-key-or-dual-token | `Assistants.cancelRun` | Cancel thread run |
| `Assistants` | `listRunSteps` | `GET /v1/threads/{thread_id}/runs/{run_id}/steps` | api-key-or-dual-token | `Assistants.listRunSteps` | List run steps |
| `Assistants` | `retrieveRunStep` | `GET /v1/threads/{thread_id}/runs/{run_id}/steps/{step_id}` | api-key-or-dual-token | `Assistants.retrieveRunStep` | Retrieve run step |
| `Assistants` | `submitRunToolOutputs` | `POST /v1/threads/{thread_id}/runs/{run_id}/submit_tool_outputs` | api-key-or-dual-token | `Assistants.submitRunToolOutputs` | Submit run tool outputs |
| `Tools` | `fetchWeb` | `POST /v1/tools/fetch` | api-key-or-dual-token | `Tools.fetchWeb` | Fetch a web page |
| `Tools` | `searchWeb` | `POST /v1/tools/search` | api-key-or-dual-token | `Tools.searchWeb` | Search the web |
| `Uploads` | `createUpload` | `POST /v1/uploads` | api-key-or-dual-token | `Uploads.createUpload` | Create upload |
| `Uploads` | `cancelUpload` | `POST /v1/uploads/{upload_id}/cancel` | api-key-or-dual-token | `Uploads.cancelUpload` | Cancel upload |
| `Uploads` | `completeUpload` | `POST /v1/uploads/{upload_id}/complete` | api-key-or-dual-token | `Uploads.completeUpload` | Complete upload |
| `Uploads` | `addUploadPartExplicit` | `POST /v1/uploads/{upload_id}/parts` | api-key-or-dual-token | `Uploads.addUploadPartExplicit` | Add upload part |
| `Vector Stores` | `listVectorStores` | `GET /v1/vector_stores` | api-key-or-dual-token | `Vector Stores.listVectorStores` | List vector stores |
| `Vector Stores` | `createVectorStore` | `POST /v1/vector_stores` | api-key-or-dual-token | `Vector Stores.createVectorStore` | Create vector store |
| `Vector Stores` | `retrieveVectorStore` | `GET /v1/vector_stores/{vector_store_id}` | api-key-or-dual-token | `Vector Stores.retrieveVectorStore` | Retrieve vector store |
| `Vector Stores` | `modifyVectorStore` | `POST /v1/vector_stores/{vector_store_id}` | api-key-or-dual-token | `Vector Stores.modifyVectorStore` | Modify vector store |
| `Vector Stores` | `deleteVectorStore` | `DELETE /v1/vector_stores/{vector_store_id}` | api-key-or-dual-token | `Vector Stores.deleteVectorStore` | Delete vector store |
| `Vector Stores` | `createVectorStoreFileBatch` | `POST /v1/vector_stores/{vector_store_id}/file_batches` | api-key-or-dual-token | `Vector Stores.createVectorStoreFileBatch` | Create vector store file batch |
| `Vector Stores` | `retrieveVectorStoreFileBatch` | `GET /v1/vector_stores/{vector_store_id}/file_batches/{batch_id}` | api-key-or-dual-token | `Vector Stores.retrieveVectorStoreFileBatch` | Retrieve vector store file batch |
| `Vector Stores` | `cancelVectorStoreFileBatch` | `POST /v1/vector_stores/{vector_store_id}/file_batches/{batch_id}/cancel` | api-key-or-dual-token | `Vector Stores.cancelVectorStoreFileBatch` | Cancel vector store file batch |
| `Vector Stores` | `listVectorStoreFileBatchFiles` | `GET /v1/vector_stores/{vector_store_id}/file_batches/{batch_id}/files` | api-key-or-dual-token | `Vector Stores.listVectorStoreFileBatchFiles` | List vector store file batch files |
| `Vector Stores` | `listVectorStoreFiles` | `GET /v1/vector_stores/{vector_store_id}/files` | api-key-or-dual-token | `Vector Stores.listVectorStoreFiles` | List vector store files |
| `Vector Stores` | `createVectorStoreFile` | `POST /v1/vector_stores/{vector_store_id}/files` | api-key-or-dual-token | `Vector Stores.createVectorStoreFile` | Create vector store file |
| `Vector Stores` | `retrieveVectorStoreFile` | `GET /v1/vector_stores/{vector_store_id}/files/{file_id}` | api-key-or-dual-token | `Vector Stores.retrieveVectorStoreFile` | Retrieve vector store file |
| `Vector Stores` | `modifyVectorStoreFile` | `POST /v1/vector_stores/{vector_store_id}/files/{file_id}` | api-key-or-dual-token | `Vector Stores.modifyVectorStoreFile` | Modify vector store file |
| `Vector Stores` | `deleteVectorStoreFile` | `DELETE /v1/vector_stores/{vector_store_id}/files/{file_id}` | api-key-or-dual-token | `Vector Stores.deleteVectorStoreFile` | Delete vector store file |
| `Vector Stores` | `searchVectorStore` | `POST /v1/vector_stores/{vector_store_id}/search` | api-key-or-dual-token | `Vector Stores.searchVectorStore` | Search vector store |
| `Videos/minimax` | `minimaxCreateVideoGeneration` | `POST /v1/video_generation` | api-key-or-dual-token | `Videos/minimax.minimaxCreateVideoGeneration` | MiniMax video generation |
| `Videos` | `listVideos` | `GET /v1/videos` | api-key-or-dual-token | `Videos.listVideos` | List videos |
| `Videos` | `createVideo` | `POST /v1/videos` | api-key-or-dual-token | `Videos.createVideo` | Create video |
| `Videos/kling` | `klingCreateAvatar` | `POST /v1/videos/avatar/image2video` | api-key-or-dual-token | `Videos/kling.klingCreateAvatar` | Kling create avatar video |
| `Videos` | `createVideoCharacter` | `POST /v1/videos/characters` | api-key-or-dual-token | `Videos.createVideoCharacter` | Create video character |
| `Videos` | `retrieveVideoCharacter` | `GET /v1/videos/characters/{character_id}` | api-key-or-dual-token | `Videos.retrieveVideoCharacter` | Retrieve video character |
| `Videos` | `editVideo` | `POST /v1/videos/edits` | api-key-or-dual-token | `Videos.editVideo` | Edit video |
| `Videos` | `extendVideo` | `POST /v1/videos/extensions` | api-key-or-dual-token | `Videos.extendVideo` | Extend video |
| `Videos/kling` | `klingCreateImageToVideo` | `POST /v1/videos/image2video` | api-key-or-dual-token | `Videos/kling.klingCreateImageToVideo` | Kling image to video |
| `Videos/kling` | `klingRetrieveImageToVideo` | `GET /v1/videos/image2video/{task_id}` | api-key-or-dual-token | `Videos/kling.klingRetrieveImageToVideo` | Kling retrieve image-to-video generation |
| `Videos/kling` | `klingCreateVideoGeneration` | `POST /v1/videos/text2video` | api-key-or-dual-token | `Videos/kling.klingCreateVideoGeneration` | Kling video generation |
| `Videos/kling` | `klingRetrieveVideoGeneration` | `GET /v1/videos/text2video/{task_id}` | api-key-or-dual-token | `Videos/kling.klingRetrieveVideoGeneration` | Kling retrieve video generation |
| `Videos` | `retrieveVideo` | `GET /v1/videos/{video_id}` | api-key-or-dual-token | `Videos.retrieveVideo` | Retrieve video |
| `Videos` | `deleteVideo` | `DELETE /v1/videos/{video_id}` | api-key-or-dual-token | `Videos.deleteVideo` | Delete video |
| `Videos` | `retrieveVideoContent` | `GET /v1/videos/{video_id}/content` | api-key-or-dual-token | `Videos.retrieveVideoContent` | Retrieve video content |
| `Videos` | `remixVideo` | `POST /v1/videos/{video_id}/remix` | api-key-or-dual-token | `Videos.remixVideo` | Remix video |
| `Audio/elevenlabs` | `elevenlabsCreateVoiceClone` | `POST /v1/voices/add` | api-key-or-dual-token | `Audio/elevenlabs.elevenlabsCreateVoiceClone` | Create an instant voice clone |
| `Responses/google` | `googleListCachedContents` | `GET /v1beta/cachedContents` | api-key-or-dual-token | `Responses/google.googleListCachedContents` | Google Gemini list cached contents |
| `Responses/google` | `googleCreateCachedContent` | `POST /v1beta/cachedContents` | api-key-or-dual-token | `Responses/google.googleCreateCachedContent` | Google Gemini create cached content |
| `Responses/google` | `googleRetrieveCachedContent` | `GET /v1beta/cachedContents/{cached_content_id}` | api-key-or-dual-token | `Responses/google.googleRetrieveCachedContent` | Google Gemini retrieve cached content |
| `Responses/google` | `googleDeleteCachedContent` | `DELETE /v1beta/cachedContents/{cached_content_id}` | api-key-or-dual-token | `Responses/google.googleDeleteCachedContent` | Google Gemini cached content |
| `Files/google` | `googleListFiles` | `GET /v1beta/files` | api-key-or-dual-token | `Files/google.googleListFiles` | Google Gemini list files |
| `Files/google` | `googleUploadFile` | `POST /v1beta/files` | api-key-or-dual-token | `Files/google.googleUploadFile` | Google Gemini upload file |
| `Files/google` | `googleRetrieveFile` | `GET /v1beta/files/{file_id}` | api-key-or-dual-token | `Files/google.googleRetrieveFile` | Google Gemini retrieve file |
| `Files/google` | `googleDeleteFile` | `DELETE /v1beta/files/{file_id}` | api-key-or-dual-token | `Files/google.googleDeleteFile` | Google Gemini delete file |
| `Videos/google` | `googleRetrieveVideoOperation` | `GET /v1beta/models/{model}/operations/{operation_id}` | api-key-or-dual-token | `Videos/google.googleRetrieveVideoOperation` | Google Gemini retrieve video operation (Veo) |
| `Embeddings/google` | `googleBatchEmbedContents` | `POST /v1beta/models/{model}:batchEmbedContents` | api-key-or-dual-token | `Embeddings/google.googleBatchEmbedContents` | Google Gemini batch embed contents |
| `Chat/google` | `googleCountTokens` | `POST /v1beta/models/{model}:countTokens` | api-key-or-dual-token | `Chat/google.googleCountTokens` | Google Gemini count tokens |
| `Embeddings/google` | `googleEmbedContent` | `POST /v1beta/models/{model}:embedContent` | api-key-or-dual-token | `Embeddings/google.googleEmbedContent` | Google Gemini embed content |
| `Chat/google` | `googleGenerateContent` | `POST /v1beta/models/{model}:generateContent` | api-key-or-dual-token | `Chat/google.googleGenerateContent` | Google Gemini generate content |
| `Images/google` | `googleGenerateImages` | `POST /v1beta/models/{model}:predict` | api-key-or-dual-token | `Images/google.googleGenerateImages` | Google Gemini image generation |
| `Videos/google` | `googleGenerateVideos` | `POST /v1beta/models/{model}:predictLongRunning` | api-key-or-dual-token | `Videos/google.googleGenerateVideos` | Google Gemini video generation (Veo) |
| `Chat/google` | `googleStreamGenerateContent` | `POST /v1beta/models/{model}:streamGenerateContent` | api-key-or-dual-token | `Chat/google.googleStreamGenerateContent` | Google Gemini stream generate content |
| `Audio/stability_ai` | `stabilityAiCreateAudio` | `POST /v2beta/audio/stable-audio-2/text-to-audio` | api-key-or-dual-token | `Audio/stability_ai.stabilityAiCreateAudio` | Stability AI text-to-audio (music and sound effects) |
| `Images/stability_ai` | `stabilityAiCreateImage` | `POST /v2beta/stable-image/generate/{mode}` | api-key-or-dual-token | `Images/stability_ai.stabilityAiCreateImage` | Stability AI image generation |
| `Videos/volcengine` | `volcengineCreateContentGenerationTask` | `POST /volcengine/api/v3/contents/generations/tasks` | api-key-or-dual-token | `Videos/volcengine.volcengineCreateContentGenerationTask` | Volcengine Ark content generation task |
| `Videos/volcengine` | `volcengineRetrieveContentGenerationTask` | `GET /volcengine/api/v3/contents/generations/tasks/{task_id}` | api-key-or-dual-token | `Videos/volcengine.volcengineRetrieveContentGenerationTask` | Volcengine Ark retrieve content generation task |
| `Images/volcengine` | `volcengineCreateImageGeneration` | `POST /volcengine/api/v3/images/generations` | api-key-or-dual-token | `Images/volcengine.volcengineCreateImageGeneration` | Volcengine Ark image generation |
| `Images/xai` | `xaiCreateImageEdit` | `POST /xai/v1/images/edits` | api-key-or-dual-token | `Images/xai.xaiCreateImageEdit` | xAI Grok Imagine image edit |
| `Images/xai` | `xaiCreateImageGeneration` | `POST /xai/v1/images/generations` | api-key-or-dual-token | `Images/xai.xaiCreateImageGeneration` | xAI Grok Imagine image generation |
| `Videos/xai` | `xaiCreateVideoEdit` | `POST /xai/v1/videos/edits` | api-key-or-dual-token | `Videos/xai.xaiCreateVideoEdit` | xAI Grok Imagine video edit |
| `Videos/xai` | `xaiCreateVideoExtension` | `POST /xai/v1/videos/extensions` | api-key-or-dual-token | `Videos/xai.xaiCreateVideoExtension` | xAI Grok Imagine video extension |
| `Videos/xai` | `xaiCreateVideoGeneration` | `POST /xai/v1/videos/generations` | api-key-or-dual-token | `Videos/xai.xaiCreateVideoGeneration` | xAI Grok Imagine video generation |
| `Videos/xai` | `xaiRetrieveVideoGeneration` | `GET /xai/v1/videos/{request_id}` | api-key-or-dual-token | `Videos/xai.xaiRetrieveVideoGeneration` | xAI Grok Imagine retrieve video generation |

### Language Packages

| Language | Package | Install | Workspace | Status |
| --- | --- | --- | --- | --- |
| TypeScript | `@sdkwork/cloudrouter-open-sdk` | `npm install @sdkwork/cloudrouter-open-sdk` | `cloudrouter-open-sdk-typescript` | materialized |
| Python | `sdkwork-cloudrouter-open-sdk` | `pip install sdkwork-cloudrouter-open-sdk` | `cloudrouter-open-sdk-python` | materialized |
| Go | `github.com/sdkwork/cloudrouter-open-sdk` | `go get github.com/sdkwork/cloudrouter-open-sdk` | `cloudrouter-open-sdk-go` | materialized |
| Java | `com.sdkwork.cloudrouter:cloudrouter-open-sdk` | `mvn dependency:get -Dartifact=com.sdkwork.cloudrouter:cloudrouter-open-sdk:LATEST` | `cloudrouter-open-sdk-java` | materialized |
| Kotlin | `com.sdkwork.cloudrouter:cloudrouter-open-sdk` | `implementation("com.sdkwork.cloudrouter:cloudrouter-open-sdk:LATEST")` | `cloudrouter-open-sdk-kotlin` | materialized |
| Rust | `cloudrouter-open-sdk` | `cargo add cloudrouter-open-sdk` | `cloudrouter-open-sdk-rust` | materialized |
| C# | `Sdkwork.CloudRouter.Open.Sdk` | `dotnet add package Sdkwork.CloudRouter.Open.Sdk` | `cloudrouter-open-sdk-csharp` | materialized |
| Swift | `CloudRouterOpenSdk` | `# Add package dependency: CloudRouterOpenSdk` | `cloudrouter-open-sdk-swift` | materialized |
| Flutter | `cloudrouter_open_sdk` | `flutter pub add cloudrouter_open_sdk` | `cloudrouter-open-sdk-flutter` | materialized |

### Dependency SDKs

No dependency SDKs declared (`sdkDependencies: []`).

### Agent And Machine Entrypoints

- [AGENTS.md](AGENTS.md) — agent integration guide
- [sdk-capabilities.json](sdk-capabilities.json) — machine-readable capability index
- [cloudrouter-open-sdk-integration/SKILL.md](skills/cloudrouter-open-sdk-integration/SKILL.md) — integration skill (declared in [skills/README.md](skills/README.md))
- Generated language READMEs: `cloudrouter-open-sdk-typescript/generated/server-openapi/README.md`, `cloudrouter-open-sdk-python/generated/server-openapi/README.md`, `cloudrouter-open-sdk-go/generated/server-openapi/README.md`, `cloudrouter-open-sdk-java/generated/server-openapi/README.md`, `cloudrouter-open-sdk-kotlin/generated/server-openapi/README.md`, `cloudrouter-open-sdk-rust/generated/server-openapi/README.md`, `cloudrouter-open-sdk-csharp/generated/server-openapi/README.md`, `cloudrouter-open-sdk-swift/generated/server-openapi/README.md`, `cloudrouter-open-sdk-flutter/generated/server-openapi/README.md`

### Regenerate And Verify

Run from the repository root:

```bash
node sdks/cloudrouter-open-sdk/bin/generate-sdk.mjs
node ../sdkwork-specs/tools/sync-sdk-docs.mjs --repo .
node ../sdkwork-specs/tools/check-sdk-docs-standard.mjs --repo .
```

### License

`AGPL-3.0-or-later` — see repository [LICENSE](../../LICENSE).
<!-- sdkwork:sdk-docs:end -->
