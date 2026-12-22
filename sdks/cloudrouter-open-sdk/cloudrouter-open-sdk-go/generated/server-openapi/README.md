# cloudrouter-open-sdk (Go)

SDKWork Cloud Router OpenAI-compatible gateway SDK go generated transport SDK

## Installation

```bash
go get github.com/sdkwork/cloudrouter-open-sdk
```

## Quick Start

```go
package main

import (
    "fmt"
    "github.com/sdkwork/cloudrouter-open-sdk"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"

)

func main() {
    cfg := sdkhttp.NewDefaultConfig("https://api.sdkwork.com")
    client := github.com/sdkwork/cloudrouter-open-sdk.NewSdkworkAiClientWithConfig(cfg)
    client.SetApiKey("your-api-key")

    // Use the SDK
    result, err := client.Recharge.ListBalance()
    if err != nil {
        panic(err)
    }
    fmt.Println(result)
}
```

## Authentication Modes (Mutually Exclusive)

Choose exactly one mode for the same client instance.

### Mode A: API Key

```go
cfg := sdkhttp.NewDefaultConfig("https://api.sdkwork.com")
client := github.com/sdkwork/cloudrouter-open-sdk.NewSdkworkAiClientWithConfig(cfg)
client.SetApiKey("your-api-key")
// Sends: Authorization: Bearer <apiKey>
```

### Mode B: Dual Token

```go
cfg := sdkhttp.NewDefaultConfig("https://api.sdkwork.com")
client := github.com/sdkwork/cloudrouter-open-sdk.NewSdkworkAiClientWithConfig(cfg)
client.SetAuthToken("your-auth-token")
client.SetAccessToken("your-access-token")
// Sends:
// Authorization: Bearer <authToken>
// Access-Token: <accessToken>
```

> Do not call `SetApiKey(...)` together with `SetAuthToken(...)` + `SetAccessToken(...)` on the same client.

## Configuration (Non-Auth)

```go
cfg := sdkhttp.NewDefaultConfig("https://api.sdkwork.com")
client := github.com/sdkwork/cloudrouter-open-sdk.NewSdkworkAiClientWithConfig(cfg)

// Set custom headers
client.SetHeader("X-Custom-Header", "value")
```

## API Modules

- `client.FilesAnthropic` - files_anthropic API
- `client.VideosZhipu` - videos_zhipu API
- `client.ImagesZhipu` - images_zhipu API
- `client.AudioAlibaba` - audio_alibaba API
- `client.ImagesAlibaba` - images_alibaba API
- `client.VideosAlibaba` - videos_alibaba API
- `client.AudioVolcengine` - audio_volcengine API
- `client.AudioBytedance` - audio_bytedance API
- `client.VideosBytedance` - videos_bytedance API
- `client.ImagesBytedance` - images_bytedance API
- `client.VideosLumaAi` - videos_luma_ai API
- `client.VideosVidu` - videos_vidu API
- `client.ImagesVidu` - images_vidu API
- `client.AudioVidu` - audio_vidu API
- `client.VideosJimeng` - videos_jimeng API
- `client.ImagesKling` - images_kling API
- `client.ImagesMinimax` - images_minimax API
- `client.VideosKling` - videos_kling API
- `client.VideosPixverse` - videos_pixverse API
- `client.ImagesRunway` - images_runway API
- `client.Assistants` - assistant API
- `client.Audio` - audio API
- `client.Batches` - batch API
- `client.Chat` - chat API
- `client.Completion` - completion API
- `client.Container` - container API
- `client.Conversation` - conversation API
- `client.Embeddings` - embedding API
- `client.Files` - file API
- `client.Flux3Video` - flux_3_video API
- `client.FluxModel` - flux_model API
- `client.GetResult` - get_result API
- `client.ImageToVideo` - image_to_video API
- `client.Images` - image API
- `client.Message` - message API
- `client.Models` - model API
- `client.Moderations` - moderation API
- `client.Music` - music API
- `client.MusicGeneration` - music_generation API
- `client.Query` - query API
- `client.Realtime` - realtime API
- `client.Recharge` - recharge API
- `client.Responses` - response API
- `client.Song` - song API
- `client.SoundGeneration` - sound_generation API
- `client.Systemone` - systemone API
- `client.T2aV2` - t2a_v2 API
- `client.TextToSpeech` - text_to_speech API
- `client.TextToImage` - text_to_image API
- `client.TextToVideo` - text_to_video API
- `client.Threads` - thread API
- `client.Tool` - tool API
- `client.Uploads` - upload API
- `client.VectorStores` - vector_store API
- `client.VideoGeneration` - video_generation API
- `client.Video` - video API
- `client.Voice` - voice API
- `client.ResponsesGoogle` - responses_google API
- `client.FilesGoogle` - files_google API
- `client.VideosGoogle` - videos_google API
- `client.EmbeddingsGoogle` - embeddings_google API
- `client.ChatGoogle` - chat_google API
- `client.ImagesGoogle` - images_google API
- `client.AudioStabilityAi` - audio_stability_ai API
- `client.ImagesStabilityAi` - images_stability_ai API
- `client.VideosVolcengine` - videos_volcengine API
- `client.ImagesVolcengine` - images_volcengine API
- `client.ImagesXai` - images_xai API
- `client.VideosXai` - videos_xai API

## Usage Examples

### files_anthropic

```go
// Anthropic list files
params := map[string]interface{}{
    "before_id": "before_id",
    "after_id": "after_id",
    "limit": 3,
}
anthropicVersion := "anthropic-version"
result, err := client.FilesAnthropic.GetListV1Files(params, anthropicVersion)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_zhipu

```go
// Zhipu retrieve video generation task
taskId := "1"
result, err := client.VideosZhipu.RetrieveAsyncResult(taskId)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_zhipu

```go
// Zhipu CogView image generation
body := sdktypes.ZhipuImageGenerationRequest{
    Model: "glm-image",
    Prompt: "prompt",
    Quality: "hd",
    Size: "size",
    UserId: "user_id",
    WatermarkEnabled: false,
}
result, err := client.ImagesZhipu.CreateGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### audio_alibaba

```go
// Alibaba Qwen TTS speech synthesis
body := sdktypes.AlibabaSpeechRequest{
    Input: map[string]sdktypes.ProviderJsonValue{
    "instructions": "instructions",
    "language_type": "Auto",
    "optimize_instructions": true,
    "text": "text",
    "voice": "voice",
},
    Model: "model",
    Parameters: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
}
result, err := client.AudioAlibaba.CreateGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_alibaba

```go
// Alibaba Wanx image generation
body := sdktypes.AlibabaImageGenerationRequest{
    Input: map[string]sdktypes.ProviderJsonValue{
    "negative_prompt": "negative_prompt",
    "prompt": "prompt",
},
    Model: "model",
    Parameters: map[string]sdktypes.ProviderJsonValue{
    "n": 1,
    "prompt_extend": false,
    "seed": 3,
    "size": "size",
    "watermark": true,
},
}
xDashScopeAsync := "enable"
result, err := client.ImagesAlibaba.CreateImageSynthesi(body, xDashScopeAsync)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_alibaba

```go
// Alibaba Wan retrieve video generation task
taskId := "1"
result, err := client.VideosAlibaba.RetrieveTask(taskId)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### audio_volcengine

```go
// Volcengine create speech
body := sdktypes.OpenAiSpeechCreateRequest{
    Input: "input",
    Instructions: "instructions",
    Model: "model",
    ResponseFormat: "mp3",
    Speed: 5,
    StreamFormat: "sse",
    Voice: "voice",
}
result, err := client.AudioVolcengine.CreateSpeech(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### audio_bytedance

```go
// ByteDance Seed TTS speech synthesis
body := sdktypes.BytedanceSpeechRequest{
    ReqParams: map[string]sdktypes.ProviderJsonValue{
    "additions": "additions",
    "audio_params": map[string]sdktypes.ProviderJsonValue{
    "format": "mp3",
    "loudness_rate": 2,
    "sample_rate": 3,
    "speech_rate": 4,
},
    "model": "model",
    "pronunciation_dict": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    "speaker": "speaker",
    "ssml": "ssml",
    "text": "text",
    "tone": []string{
    "item",
},
},
}
xApiResourceId := "seed-tts-2.0"
xApiRequestId := "X-Api-Request-Id"
result, err := client.AudioBytedance.CreateUnidirectional(body, xApiResourceId, xApiRequestId)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_bytedance

```go
// ByteDance Seedance video generation
body := sdktypes.BytedanceVideoGenerationRequest{
    CallbackUrl: "callback_url",
    CameraFixed: false,
    Content: []sdktypes.ArkContentPart{
    sdktypes.ArkContentPart{
        AudioUrl: map[string]sdktypes.ProviderJsonValue{
        "url": "url",
    },
        DraftTask: map[string]sdktypes.ProviderJsonValue{
        "id": "id",
    },
        ImageUrl: map[string]sdktypes.ProviderJsonValue{
        "url": "url",
    },
        Role: "first_frame",
        Text: "text",
        Type: "text",
        VideoUrl: map[string]sdktypes.ProviderJsonValue{
        "url": "url",
    },
    },
},
    Draft: false,
    Duration: 5,
    ExecutionExpiresAfter: 6,
    Frames: 7,
    GenerateAudio: false,
    Model: "model",
    OmniReferenceTaskType: "auto",
    OutputFormat: "mp4",
    Priority: 12,
    Ratio: "16:9",
    Resolution: "480p",
    ReturnLastFrame: true,
    SafetyIdentifier: "safety_identifier",
    Seed: 17,
    ServiceTier: "default",
    Tools: []sdktypes.ArkWebSearchTool{
    sdktypes.ArkWebSearchTool{
        Type: "web_search",
    },
},
    Watermark: false,
}
result, err := client.VideosBytedance.CreateApiV3ContentsGenerationsTask(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_bytedance

```go
// ByteDance Seedream image generation
body := sdktypes.BytedanceImageGenerationRequest{
    Background: "transparent",
    Image: "image",
    LayerDecomposition: true,
    Model: "model",
    OptimizePromptOptions: map[string]sdktypes.ProviderJsonValue{
    "mode": "standard",
},
    OutputFormat: "png",
    Prompt: "prompt",
    ResponseFormat: "url",
    SequentialImageGeneration: "auto",
    SequentialImageGenerationOptions: map[string]sdktypes.ProviderJsonValue{
    "max_images": 1,
},
    Size: "size",
    Stream: false,
    Tools: []sdktypes.ArkWebSearchTool{
    sdktypes.ArkWebSearchTool{
        Type: "web_search",
    },
},
    Watermark: false,
}
result, err := client.ImagesBytedance.CreateApiV3ImagesGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_luma_ai

```go
// Luma Dream Machine video generation
body := sdktypes.LumaVideoGenerationRequest{
    AspectRatio: "1:1",
    CallbackUrl: "callback_url",
    Concepts: []sdktypes.LumaConcept{
    sdktypes.LumaConcept{
        Key: "key",
    },
},
    Duration: "duration",
    GenerationType: "video",
    Keyframes: map[string]sdktypes.ProviderJsonValue{
    "frame0": map[string]sdktypes.ProviderJsonValue{
    "id": "id",
    "type": "image",
    "url": "url",
},
    "frame1": map[string]sdktypes.ProviderJsonValue{
    "id": "id",
    "type": "image",
    "url": "url",
},
},
    Loop: true,
    Model: "ray-2",
    Prompt: "prompt",
    Resolution: "resolution",
}
result, err := client.VideosLumaAi.CreateVideo(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_vidu

```go
// Vidu image to video
body := sdktypes.ViduImageToVideoRequest{
    Audio: true,
    CallbackUrl: "callback_url",
    Duration: 3,
    Images: []string{
    "item",
},
    IsRec: true,
    MetaData: "meta_data",
    Model: "model",
    OffPeak: false,
    Payload: "payload",
    Prompt: "prompt",
    Resolution: "resolution",
    Seed: 12,
    Watermark: true,
    WmPosition: 14,
    WmUrl: "wm_url",
}
result, err := client.VideosVidu.CreateImg2video(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_vidu

```go
// Vidu reference to image
body := sdktypes.ViduReferenceToImageRequest{
    AspectRatio: "aspect_ratio",
    Bgm: false,
    CallbackUrl: "callback_url",
    Images: []string{
    "item",
},
    Model: "model",
    OffPeak: false,
    Payload: "payload",
    Prompt: "prompt",
    Resolution: "resolution",
    Seed: 10,
}
result, err := client.ImagesVidu.CreateReference2image(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### audio_vidu

```go
// Vidu text to audio
body := sdktypes.ViduTextToAudioRequest{
    Bgm: true,
    CallbackUrl: "callback_url",
    Duration: 3,
    Model: "model",
    OffPeak: true,
    Payload: "payload",
    Prompt: "prompt",
    Seed: 8,
}
result, err := client.AudioVidu.CreateText2audio(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_jimeng

```go
// Jimeng retrieve video generation task
taskId := "1"
result, err := client.VideosJimeng.ListV1Tasks(taskId)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_kling

```go
// Kling image generation
body := sdktypes.KlingImageGenerationRequest{
    AspectRatio: "16:9",
    CallbackUrl: "callback_url",
    ElementList: []sdktypes.KlingElementReference{
    sdktypes.KlingElementReference{
        ElementId: 1,
    },
},
    ExternalTaskId: "external_task_id",
    HumanFidelity: 5,
    Image: "image",
    ImageFidelity: 7,
    ImageReference: "subject",
    ModelName: "kling-v2-1",
    N: 10,
    NegativePrompt: "negative_prompt",
    Prompt: "prompt",
    Resolution: "1k",
    WatermarkInfo: map[string]sdktypes.ProviderJsonValue{
    "enabled": true,
},
}
result, err := client.ImagesKling.CreateV1ImagesGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_minimax

```go
// MiniMax image generation
body := sdktypes.MinimaxImageGenerationRequest{
    AspectRatio: "1:1",
    Height: 2,
    Model: "image-01",
    N: 4,
    Prompt: "prompt",
    PromptOptimizer: false,
    ResponseFormat: "url",
    Seed: 8,
    SubjectReference: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    Width: 10,
}
result, err := client.ImagesMinimax.CreateV1ImageGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_kling

```go
// Kling create motion control video
body := sdktypes.KlingMotionControlRequest{
    CallbackUrl: "callback_url",
    Image: "image",
    ModelName: "model_name",
    Prompt: "prompt",
    Video: "video",
}
result, err := client.VideosKling.CreateKling(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_pixverse

```go
// PixVerse retrieve video generation
videoId := "1"
aiTraceId := "Ai-trace-id"
result, err := client.VideosPixverse.RetrieveResult(videoId, aiTraceId)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_runway

```go
// Runway retrieve task
taskId := "1"
xRunwayVersion := "2024-11-06"
result, err := client.ImagesRunway.ListV1Tasks(taskId, xRunwayVersion)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### assistant

```go
// List assistants
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.Assistants.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### audio

```go
// List voice consents
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.Audio.GetListVoiceConsents(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### batch

```go
// List batches
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.Batches.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### chat

```go
// List stored chat completions
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
    "model": "model",
    "metadata": "metadata",
}
result, err := client.Chat.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### completion

```go
// Create completion
body := sdktypes.OpenAiCompletionCreateRequest{
    BestOf: 1,
    Echo: false,
    FrequencyPenalty: 3,
    LogitBias: map[string]float64{
    "value": 1,
},
    Logprobs: 5,
    MaxTokens: 6,
    Model: "model",
    N: 8,
    PresencePenalty: 9,
    Prompt: "prompt",
    Seed: 11,
    Stop: "stop",
    Stream: true,
    StreamOptions: map[string]sdktypes.ProviderJsonValue{
    "include_usage": true,
},
    Suffix: "suffix",
    Temperature: 16,
    TopP: 17,
    User: "user",
}
result, err := client.Completion.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### container

```go
// List containers
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.Container.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### conversation

```go
// List conversations
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.Conversation.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### embedding

```go
// Create embeddings
body := sdktypes.OpenAiEmbeddingsRequest{
    Dimensions: 1,
    EncodingFormat: "float",
    Input: "input",
    Model: "model",
    User: "user",
}
result, err := client.Embeddings.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### file

```go
// MiniMax retrieve video file
params := map[string]interface{}{
    "file_id": "file_id",
}
result, err := client.Files.ListRetrieve(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### flux_3_video

```go
// Black Forest Labs FLUX 3 video generation
body := sdktypes.BlackForestLabsVideoGenerationRequest{
    AspectRatio: "21:9",
    Draft: false,
    DraftCache: "draft_cache",
    Duration: 4,
    GenerateAudio: true,
    Keyframes: "keyframes",
    Mode: "t2v",
    Prompt: "prompt",
    Resolution: "hd",
    SafetyTolerance: 10,
    StartVideo: "start_video",
    User: "user",
    Version: "version",
}
result, err := client.Flux3Video.CreateFlux3Video(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### flux_model

```go
// Black Forest Labs FLUX image generation
model := "model"
body := sdktypes.BlackForestLabsImageGenerationRequest{
    AspectRatio: "aspect_ratio",
    AutoCrop: false,
    Bottom: 3,
    DilatePixels: 4,
    DisablePup: true,
    FinetuneId: "finetune_id",
    FinetuneStrength: 7,
    Garment: "garment",
    Grounding: true,
    Guidance: 10,
    Height: 11,
    Image: "image",
    ImagePrompt: "image_prompt",
    ImagePromptStrength: 14,
    Images: "images",
    InputImage: "input_image",
    InputImage2: "input_image_2",
    InputImage3: "input_image_3",
    InputImage4: "input_image_4",
    InputImage5: "input_image_5",
    InputImage6: "input_image_6",
    InputImage7: "input_image_7",
    InputImage8: "input_image_8",
    InputImageBlobPath: "input_image_blob_path",
    Left: 25,
    Mask: "mask",
    Mode: "high",
    OutputFormat: "jpeg",
    Person: "person",
    Prompt: "prompt",
    PromptUpsampling: true,
    Raw: false,
    ReferenceOffsetX: 33,
    ReferenceOffsetY: 34,
    Resolution: "768sq",
    Right: 36,
    SafetyTolerance: 37,
    Seed: 38,
    Steps: 39,
    Top: 40,
    User: "user",
    Version: "version",
    WebhookSecret: "webhook_secret",
    WebhookUrl: "webhook_url",
    Width: 45,
}
result, err := client.FluxModel.CreateFluxModel(model, body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### get_result

```go
// Black Forest Labs retrieve generation result
params := map[string]interface{}{
    "id": "id",
}
result, err := client.GetResult.ListGetResult(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### image_to_video

```go
// Runway image to video
body := sdktypes.RunwayImageToVideoRequest{
    Audio: true,
    Bitrate: "standard",
    CfgScale: 3,
    ContentModeration: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Draft: true,
    Duration: 6,
    Model: "model",
    NegativePrompt: "negativePrompt",
    OutputFormat: "mp4",
    PromptExpansionMode: "disabled",
    PromptImage: "promptImage",
    PromptText: "promptText",
    ProresProfile: "422",
    ProviderSettings: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Ratio: "ratio",
    ReferenceAudio: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    ReferenceVideos: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    References: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    Resolution: "480p",
    Seed: 20,
}
xRunwayVersion := "2024-11-06"
result, err := client.ImageToVideo.CreateImageToVideo(body, xRunwayVersion)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### image

```go
// Create image edit
body := sdktypes.OpenAiImageEditRequest{
    Background: "transparent",
    Complexity: "low",
    FrameCount: 3,
    FrameDurationMs: 4,
    Images: []sdktypes.OpenAiImageReferenceInput{
    "item",
},
    InputFidelity: "high",
    Markup: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Mask: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Model: "model",
    Moderation: "low",
    N: 11,
    OutputCompression: 12,
    OutputFormat: "png",
    PartialImages: 14,
    Prompt: "prompt",
    Quality: "low",
    SafetyIdentifier: "safety_identifier",
    Size: "size",
    Stream: true,
    Svg: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    User: "user",
}
result, err := client.Images.CreateEdit(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### message

```go
// Anthropic list message batches
params := map[string]interface{}{
    "before_id": "before_id",
    "after_id": "after_id",
    "limit": 3,
}
anthropicVersion := "anthropic-version"
result, err := client.Message.GetListBatches(params, anthropicVersion)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### model

```go
// List models
params := map[string]interface{}{
    "channel": "llm",
}
result, err := client.Models.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### moderation

```go
// Create moderation
body := sdktypes.OpenAiModerationCreateRequest{
    Input: "input",
    Model: "model",
}
result, err := client.Moderations.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### music

```go
// Suno music generation
body := sdktypes.SunoMusicGenerationRequest{
    CallbackUrl: "callback_url",
    Duration: 2,
    Model: "model",
    NegativeTags: "negative_tags",
    Prompt: "prompt",
    Tags: "tags",
    Title: "title",
}
result, err := client.Music.CreateGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### music_generation

```go
// Minimax create music generation
body := sdktypes.MiniMaxMusicGenerationRequest{
    AudioBase64: "audio_base64",
    AudioSetting: map[string]sdktypes.ProviderJsonValue{
    "bitrate": 32000,
    "format": "mp3",
    "sample_rate": 16000,
},
    AudioUrl: "audio_url",
    CoverFeatureId: "cover_feature_id",
    IsInstrumental: true,
    Lyrics: "lyrics",
    LyricsOptimizer: true,
    Model: "music-3.0",
    OutputFormat: "url",
    Prompt: "prompt",
    Stream: true,
}
result, err := client.MusicGeneration.CreateMusicGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### query

```go
// MiniMax retrieve video generation task
params := map[string]interface{}{
    "task_id": "task_id",
}
result, err := client.Query.ListVideoGeneration(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### realtime

```go
// Create realtime call
body := sdktypes.OpenAiRealtimeCallCreateRequest{
    Metadata: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Sdp: "sdp",
    Session: "session",
}
result, err := client.Realtime.CreateCall(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### recharge

```go
// Relay recharge balance
result, err := client.Recharge.ListBalance()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### response

```go
// Create response
body := sdktypes.OpenAiResponsesRequest{
    Background: true,
    Conversation: "conversation",
    Include: []string{
    "item",
},
    Input: "input",
    Instructions: "instructions",
    MaxOutputTokens: 6,
    MaxToolCalls: 7,
    Metadata: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Model: "model",
    ParallelToolCalls: false,
    PreviousResponseId: "previous_response_id",
    Prompt: map[string]sdktypes.ProviderJsonValue{
    "id": "id",
    "variables": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    "version": "version",
},
    PromptCacheKey: "prompt_cache_key",
    Reasoning: map[string]sdktypes.ProviderJsonValue{
    "effort": "none",
    "summary": "auto",
},
    ServiceTier: "auto",
    Store: false,
    Stream: true,
    Temperature: 18,
    Text: map[string]sdktypes.ProviderJsonValue{
    "format": map[string]sdktypes.ProviderJsonValue{
    "json_schema": map[string]sdktypes.ProviderJsonValue{
    "description": "description",
    "name": "name",
    "schema": map[string]sdktypes.ProviderJsonValue{
    "additionalProperties": "additionalProperties",
    "description": "description",
    "enum": []sdktypes.ProviderJsonValue{
    "item",
},
    "items": "items",
    "properties": map[string]interface{}{
    "value": "value",
},
    "required": []string{
    "item",
},
    "type": "type",
},
    "strict": false,
},
    "type": "text",
},
},
    ToolChoice: "tool_choice",
    Tools: []sdktypes.OpenAiTool{
    sdktypes.OpenAiTool{
        Description: "description",
        Function: map[string]sdktypes.ProviderJsonValue{
        "description": "description",
        "name": "name",
        "parameters": map[string]sdktypes.ProviderJsonValue{
        "additionalProperties": "additionalProperties",
        "description": "description",
        "enum": []sdktypes.ProviderJsonValue{
        "item",
    },
        "items": "items",
        "properties": map[string]interface{}{
        "value": "value",
    },
        "required": []string{
        "item",
    },
        "type": "type",
    },
        "strict": false,
    },
        Name: "name",
        Parameters: map[string]sdktypes.ProviderJsonValue{
        "additionalProperties": "additionalProperties",
        "description": "description",
        "enum": []sdktypes.ProviderJsonValue{
        "item",
    },
        "items": "items",
        "properties": map[string]interface{}{
        "value": "value",
    },
        "required": []string{
        "item",
    },
        "type": "type",
    },
        Strict: true,
        Type: "type",
    },
},
    TopLogprobs: 22,
    TopP: 23,
    Truncation: "auto",
    User: "user",
}
result, err := client.Responses.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### song

```go
// Mureka song generation
body := sdktypes.MurekaMusicGenerationRequest{
    CallbackUrl: "callback_url",
    Duration: 2,
    Lyrics: "lyrics",
    Model: "model",
    Prompt: "prompt",
    ReferenceAudioUrl: "reference_audio_url",
    Tags: []string{
    "item",
},
    Title: "title",
}
result, err := client.Song.CreateGenerate(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### sound_generation

```go
// Generate sound effect
body := sdktypes.ElevenLabsSoundGenerationRequest{
    DurationSeconds: 1,
    Loop: false,
    ModelId: "eleven_text_to_sound_v2",
    PromptInfluence: 4,
    Text: "text",
}
params := map[string]interface{}{
    "output_format": "output_format",
}
result, err := client.SoundGeneration.CreateSoundGeneration(body, params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### systemone

```go
// TypeSafe AI System One decision
body := sdktypes.TypeSafeSystemOneRequest{
    Model: "model",
    Questions: map[string]sdktypes.TypeSafeQuestion{
    "value": map[string]sdktypes.ProviderJsonValue{
    "criteria": "criteria",
    "instructions": "instructions",
    "type": "choice",
},
},
    State: "state",
}
result, err := client.Systemone.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### t2a_v2

```go
// MiniMax speech synthesis
body := sdktypes.MinimaxTextToSpeechRequest{
    AudioSetting: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    LanguageBoost: "language_boost",
    Model: "speech-2.8-hd",
    OutputFormat: "url",
    PronunciationDict: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Stream: false,
    StreamOptions: map[string]sdktypes.ProviderJsonValue{
    "exclude_aggregated_audio": true,
},
    SubtitleEnable: false,
    SubtitleType: "sentence",
    Text: "text",
    TextNormalizationMode: "basic",
    TimbreWeights: []sdktypes.MinimaxTimbreWeight{
    sdktypes.MinimaxTimbreWeight{
        VoiceId: "voice_id",
        Weight: 2,
    },
},
    VoiceModify: map[string]sdktypes.ProviderJsonValue{
    "intensity": 1,
    "pitch": 2,
    "sound_effects": "spacious_echo",
    "timbre": 4,
},
    VoiceSetting: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
}
result, err := client.T2aV2.CreateT2aV(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### text_to_speech

```go
// Synthesize speech
voiceId := "1"
body := sdktypes.ElevenLabsTextToSpeechRequest{
    ApplyLanguageTextNormalization: true,
    ApplyTextNormalization: "auto",
    AudioEffects: map[string]sdktypes.ProviderJsonValue{
    "background_noise_id": "background_noise_id",
    "distance": 2,
    "environment_id": "environment_id",
    "filter_preset_id": "filter_preset_id",
    "pan": 5,
    "send_level": 6,
},
    LanguageCode: "language_code",
    ModelId: "model_id",
    NextRequestIds: []string{
    "item",
},
    NextText: "next_text",
    PreviousRequestIds: []string{
    "item",
},
    PreviousText: "previous_text",
    PronunciationDictionaryLocators: []sdktypes.ElevenLabsPronunciationDictionaryLocator{
    sdktypes.ElevenLabsPronunciationDictionaryLocator{
        PronunciationDictionaryId: "pronunciation_dictionary_id",
        VersionId: "version_id",
    },
},
    Seed: 11,
    Text: "text",
    UsePvcAsIvc: true,
    VoiceSettings: map[string]sdktypes.ProviderJsonValue{
    "clone_strength": 1,
    "similarity_boost": 2,
    "speed": 3,
    "stability": 4,
    "style": 5,
    "use_speaker_boost": false,
},
}
params := map[string]interface{}{
    "output_format": "output_format",
}
result, err := client.TextToSpeech.CreateTextToSpeech(voiceId, body, params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### text_to_image

```go
// Runway image generation
body := sdktypes.RunwayTextToImageRequest{
    Background: "transparent",
    BackgroundColor: "backgroundColor",
    Colors: []string{
    "item",
},
    ContentModeration: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Edit: true,
    Grounding: false,
    MaskUri: "maskUri",
    Model: "model",
    OutputCount: 9,
    OutputFormat: "webp",
    PreciseEdit: true,
    PromptText: "promptText",
    Quality: "low",
    Ratio: "ratio",
    ReferenceImages: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    Seed: 16,
    ThinkingLevel: "minimal",
}
xRunwayVersion := "2024-11-06"
result, err := client.TextToImage.CreateTextToImage(body, xRunwayVersion)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### text_to_video

```go
// Runway text to video
body := sdktypes.RunwayTextToVideoRequest{
    Audio: true,
    Bitrate: "standard",
    CfgScale: 3,
    ContentModeration: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Draft: true,
    DraftTaskId: "draftTaskId",
    Duration: 7,
    Model: "model",
    NegativePrompt: "negativePrompt",
    OutputFormat: "mp4",
    PromptExpansionMode: "disabled",
    PromptText: "promptText",
    ProresProfile: "422",
    ProviderSettings: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Ratio: "ratio",
    ReferenceAudio: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    ReferenceVideos: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    References: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
},
    Resolution: "480p",
    Seed: 20,
}
xRunwayVersion := "2024-11-06"
result, err := client.TextToVideo.CreateTextToVideo(body, xRunwayVersion)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### thread

```go
// Create thread
body := sdktypes.OpenAiThreadCreateRequest{
    Messages: []sdktypes.OpenAiThreadMessageCreateRequest{
    sdktypes.OpenAiThreadMessageCreateRequest{
        Attachments: []sdktypes.ProviderJsonValue{
        "item",
    },
        Content: "content",
        Metadata: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        Role: "role",
    },
},
    Metadata: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    ToolResources: "tool_resources",
}
result, err := client.Threads.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### tool

```go
// Fetch a web page
body := sdktypes.OpenAiDeepSeekWebFetchRequest{
    Url: "url",
}
result, err := client.Tool.CreateFetch(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### upload

```go
// Create upload
body := sdktypes.OpenAiUploadCreateRequest{
    Bytes: 1,
    ExpiresAfter: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Filename: "filename",
    MimeType: "mime_type",
    Purpose: "purpose",
}
result, err := client.Uploads.Create(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### vector_store

```go
// List vector stores
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.VectorStores.ListVectorStore(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### video_generation

```go
// MiniMax video generation
body := sdktypes.MinimaxVideoGenerationRequest{
    CallbackUrl: "callback_url",
    Duration: 2,
    FastPretreatment: true,
    FirstFrameImage: "first_frame_image",
    LastFrameImage: "last_frame_image",
    Model: "MiniMax-Hailuo-2.3",
    Prompt: "prompt",
    PromptOptimizer: false,
    Resolution: "720P",
}
result, err := client.VideoGeneration.CreateVideoGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### video

```go
// List videos
params := map[string]interface{}{
    "limit": 1,
    "order": "asc",
    "after": "after",
    "before": "before",
}
result, err := client.Video.List(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### voice

```go
// Create an instant voice clone
body := sdktypes.ElevenLabsVoiceAddRequest{
    Description: "description",
    Files: [][]byte{
    []byte("sample"),
},
    Labels: map[string]string{
    "value": "value",
},
    Name: "name",
    RemoveBackgroundNoise: true,
}
result, err := client.Voice.CreateAdd(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### responses_google

```go
// Google Gemini list cached contents
params := map[string]interface{}{
    "pageSize": 1,
    "pageToken": "pageToken",
}
result, err := client.ResponsesGoogle.ListCachedContent(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### files_google

```go
// Google Gemini list files
params := map[string]interface{}{
    "pageSize": 1,
    "pageToken": "pageToken",
}
result, err := client.FilesGoogle.ListFile(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_google

```go
// Google Gemini retrieve video operation (Veo)
model := "model"
operationId := "1"
result, err := client.VideosGoogle.RetrieveOperation(model, operationId)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### embeddings_google

```go
// Google Gemini batch embed contents
model := "model"
body := sdktypes.GoogleBatchEmbedContentsRequest{
    Requests: []sdktypes.GoogleEmbedContentRequest{
    sdktypes.GoogleEmbedContentRequest{
        Content: map[string]sdktypes.ProviderJsonValue{
        "parts": []sdktypes.GooglePart{
        sdktypes.GooglePart{
            AudioTranscription: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            CodeExecutionResult: map[string]sdktypes.ProviderJsonValue{
            "outcome": "outcome",
            "output": "output",
        },
            ExecutableCode: map[string]sdktypes.ProviderJsonValue{
            "code": "code",
            "language": "language",
        },
            FileData: map[string]sdktypes.ProviderJsonValue{
            "fileUri": "fileUri",
            "mimeType": "mimeType",
        },
            FunctionCall: map[string]sdktypes.ProviderJsonValue{
            "args": map[string]interface{}{
            "value": "value",
        },
            "name": "name",
        },
            FunctionResponse: map[string]sdktypes.ProviderJsonValue{
            "name": "name",
            "response": map[string]interface{}{
            "value": "value",
        },
        },
            InlineData: map[string]sdktypes.ProviderJsonValue{
            "data": "data",
            "mimeType": "mimeType",
        },
            MediaProcessing: "MEDIA_PROCESSING_UNSPECIFIED",
            MediaResolution: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            PartMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            SpeechMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            Text: "text",
            Thought: true,
            ThoughtSignature: "thoughtSignature",
            ToolCall: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            ToolResponse: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            VideoMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
        },
    },
        "role": "role",
    },
        EmbedContentConfig: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        Model: "model",
        OutputDimensionality: 4,
        TaskType: "TASK_TYPE_UNSPECIFIED",
        Title: "title",
    },
},
}
result, err := client.EmbeddingsGoogle.CreateModelBatchEmbedContent(model, body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### chat_google

```go
// Google Gemini count tokens
model := "model"
body := sdktypes.GoogleCountTokensRequest{
    Contents: []sdktypes.GoogleContent{
    sdktypes.GoogleContent{
        Parts: []sdktypes.GooglePart{
        sdktypes.GooglePart{
            AudioTranscription: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            CodeExecutionResult: map[string]sdktypes.ProviderJsonValue{
            "outcome": "outcome",
            "output": "output",
        },
            ExecutableCode: map[string]sdktypes.ProviderJsonValue{
            "code": "code",
            "language": "language",
        },
            FileData: map[string]sdktypes.ProviderJsonValue{
            "fileUri": "fileUri",
            "mimeType": "mimeType",
        },
            FunctionCall: map[string]sdktypes.ProviderJsonValue{
            "args": map[string]interface{}{
            "value": "value",
        },
            "name": "name",
        },
            FunctionResponse: map[string]sdktypes.ProviderJsonValue{
            "name": "name",
            "response": map[string]interface{}{
            "value": "value",
        },
        },
            InlineData: map[string]sdktypes.ProviderJsonValue{
            "data": "data",
            "mimeType": "mimeType",
        },
            MediaProcessing: "MEDIA_PROCESSING_UNSPECIFIED",
            MediaResolution: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            PartMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            SpeechMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            Text: "text",
            Thought: true,
            ThoughtSignature: "thoughtSignature",
            ToolCall: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            ToolResponse: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            VideoMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
        },
    },
        Role: "role",
    },
},
    GenerateContentRequest: map[string]sdktypes.ProviderJsonValue{
    "cachedContent": "cachedContent",
    "contents": []sdktypes.GoogleContent{
    sdktypes.GoogleContent{
        Parts: []sdktypes.GooglePart{
        sdktypes.GooglePart{
            AudioTranscription: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            CodeExecutionResult: map[string]sdktypes.ProviderJsonValue{
            "outcome": "outcome",
            "output": "output",
        },
            ExecutableCode: map[string]sdktypes.ProviderJsonValue{
            "code": "code",
            "language": "language",
        },
            FileData: map[string]sdktypes.ProviderJsonValue{
            "fileUri": "fileUri",
            "mimeType": "mimeType",
        },
            FunctionCall: map[string]sdktypes.ProviderJsonValue{
            "args": map[string]interface{}{
            "value": "value",
        },
            "name": "name",
        },
            FunctionResponse: map[string]sdktypes.ProviderJsonValue{
            "name": "name",
            "response": map[string]interface{}{
            "value": "value",
        },
        },
            InlineData: map[string]sdktypes.ProviderJsonValue{
            "data": "data",
            "mimeType": "mimeType",
        },
            MediaProcessing: "MEDIA_PROCESSING_UNSPECIFIED",
            MediaResolution: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            PartMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            SpeechMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            Text: "text",
            Thought: true,
            ThoughtSignature: "thoughtSignature",
            ToolCall: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            ToolResponse: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
            VideoMetadata: map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
        },
    },
        Role: "role",
    },
},
    "continuationToken": "continuationToken",
    "generationConfig": map[string]sdktypes.ProviderJsonValue{
    "audioTranscriptionConfig": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    "candidateCount": 2,
    "enableAffectiveDialog": true,
    "enableEnhancedCivicAnswers": false,
    "frequencyPenalty": 5,
    "imageConfig": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    "logprobs": 7,
    "maxOutputTokens": 8,
    "mediaResolution": "MEDIA_RESOLUTION_UNSPECIFIED",
    "presencePenalty": 10,
    "responseFormat": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    "responseJsonSchema": "responseJsonSchema",
    "responseLogprobs": true,
    "responseMimeType": "responseMimeType",
    "responseModalities": []string{
    "item",
},
    "responseSchema": map[string]sdktypes.ProviderJsonValue{
    "description": "description",
    "enum": []string{
    "item",
},
    "format": "format",
    "items": "items",
    "nullable": true,
    "properties": map[string]interface{}{
    "value": "value",
},
    "required": []string{
    "item",
},
    "type": "type",
},
    "seed": 17,
    "speechConfig": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    "stopSequences": []string{
    "item",
},
    "temperature": 20,
    "thinkingConfig": map[string]sdktypes.ProviderJsonValue{
    "includeThoughts": true,
    "thinkingBudget": 2,
},
    "topK": 22,
    "topP": 23,
    "translationConfig": map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
},
    "labels": map[string]string{
    "value": "value",
},
    "model": "model",
    "safetySettings": []sdktypes.GoogleSafetySetting{
    sdktypes.GoogleSafetySetting{
        Category: "category",
        Threshold: "threshold",
    },
},
    "serviceTier": "unspecified",
    "store": true,
    "systemInstruction": map[string]sdktypes.ProviderJsonValue{
    "parts": []sdktypes.GooglePart{
    sdktypes.GooglePart{
        AudioTranscription: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        CodeExecutionResult: map[string]sdktypes.ProviderJsonValue{
        "outcome": "outcome",
        "output": "output",
    },
        ExecutableCode: map[string]sdktypes.ProviderJsonValue{
        "code": "code",
        "language": "language",
    },
        FileData: map[string]sdktypes.ProviderJsonValue{
        "fileUri": "fileUri",
        "mimeType": "mimeType",
    },
        FunctionCall: map[string]sdktypes.ProviderJsonValue{
        "args": map[string]interface{}{
        "value": "value",
    },
        "name": "name",
    },
        FunctionResponse: map[string]sdktypes.ProviderJsonValue{
        "name": "name",
        "response": map[string]interface{}{
        "value": "value",
    },
    },
        InlineData: map[string]sdktypes.ProviderJsonValue{
        "data": "data",
        "mimeType": "mimeType",
    },
        MediaProcessing: "MEDIA_PROCESSING_UNSPECIFIED",
        MediaResolution: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        PartMetadata: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        SpeechMetadata: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        Text: "text",
        Thought: true,
        ThoughtSignature: "thoughtSignature",
        ToolCall: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        ToolResponse: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        VideoMetadata: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
    },
},
    "role": "role",
},
    "toolConfig": map[string]sdktypes.ProviderJsonValue{
    "functionCallingConfig": map[string]sdktypes.ProviderJsonValue{
    "allowedFunctionNames": []string{
    "item",
},
    "mode": "mode",
},
},
    "tools": []sdktypes.GoogleTool{
    sdktypes.GoogleTool{
        CodeExecution: map[string]sdktypes.ProviderJsonValue{
        "enabled": true,
    },
        ComputerUse: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        FileSearch: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        FunctionDeclarations: []sdktypes.GoogleFunctionDeclaration{
        sdktypes.GoogleFunctionDeclaration{
            Description: "description",
            Name: "name",
            Parameters: map[string]sdktypes.ProviderJsonValue{
            "description": "description",
            "enum": []string{
            "item",
        },
            "format": "format",
            "items": "items",
            "nullable": true,
            "properties": map[string]interface{}{
            "value": "value",
        },
            "required": []string{
            "item",
        },
            "type": "type",
        },
            Response: map[string]sdktypes.ProviderJsonValue{
            "description": "description",
            "enum": []string{
            "item",
        },
            "format": "format",
            "items": "items",
            "nullable": true,
            "properties": map[string]interface{}{
            "value": "value",
        },
            "required": []string{
            "item",
        },
            "type": "type",
        },
        },
    },
        GoogleMaps: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        GoogleSearch: map[string]sdktypes.ProviderJsonValue{
        "dynamicRetrievalConfig": map[string]sdktypes.ProviderJsonValue{
        "dynamicThreshold": 1,
        "mode": "mode",
    },
    },
        GoogleSearchRetrieval: map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        McpServers: []map[string]sdktypes.ProviderJsonValue{
        map[string]sdktypes.ProviderJsonValue{
            "value": "value",
        },
    },
        UrlContext: map[string]sdktypes.ProviderJsonValue{
        "allowedDomains": []string{
        "item",
    },
    },
    },
},
},
}
result, err := client.ChatGoogle.CreateModelCountToken(model, body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_google

```go
// Google Gemini image generation
model := "model"
body := sdktypes.GeminiImageGenerationRequest{
    Instances: []map[string]sdktypes.ProviderJsonValue{
    map[string]sdktypes.ProviderJsonValue{
        "image": map[string]sdktypes.ProviderJsonValue{
        "value": "value",
    },
        "prompt": "prompt",
    },
},
    Parameters: map[string]sdktypes.ProviderJsonValue{
    "aspectRatio": "aspectRatio",
    "personGeneration": "personGeneration",
    "sampleCount": 3,
},
}
result, err := client.ImagesGoogle.CreateModelPredict(model, body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### audio_stability_ai

```go
// Stability AI text-to-audio (music and sound effects)
body := sdktypes.StabilityAudioRequest{
    CfgScale: 1,
    Duration: 2,
    Model: "stable-audio-2",
    OutputFormat: "mp3",
    Prompt: "prompt",
    Seed: 6,
    Steps: 7,
}
result, err := client.AudioStabilityAi.CreateTextToAudio(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_stability_ai

```go
// Stability AI image generation
mode := "mode"
body := sdktypes.StabilityImageGenerationRequest{
    AspectRatio: "21:9",
    CfgScale: 2,
    Image: "image",
    Mode: "text-to-image",
    Model: "sd3.5-large",
    NegativePrompt: "negative_prompt",
    OutputFormat: "png",
    Prompt: "prompt",
    Seed: 9,
    Strength: 10,
    StylePreset: "style_preset",
}
accept := "application/json"
result, err := client.ImagesStabilityAi.CreateGenerate(mode, body, accept)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_volcengine

```go
// Volcengine Ark content generation task
body := sdktypes.VolcengineContentGenerationTaskCreateRequest{
    CallbackUrl: "callback_url",
    CameraFixed: false,
    Content: []sdktypes.VolcengineContentPart{
    sdktypes.VolcengineContentPart{
        AudioUrl: map[string]sdktypes.ProviderJsonValue{
        "url": "url",
    },
        DraftTask: map[string]sdktypes.ProviderJsonValue{
        "id": "id",
    },
        ImageUrl: map[string]sdktypes.ProviderJsonValue{
        "url": "url",
    },
        Role: "first_frame",
        Text: "text",
        Type: "text",
        VideoUrl: map[string]sdktypes.ProviderJsonValue{
        "url": "url",
    },
    },
},
    Draft: false,
    Duration: 5,
    ExecutionExpiresAfter: 6,
    Frames: 7,
    GenerateAudio: false,
    Model: "model",
    OmniReferenceTaskType: "auto",
    OutputFormat: "mp4",
    Priority: 12,
    Ratio: "16:9",
    Resolution: "480p",
    ReturnLastFrame: true,
    SafetyIdentifier: "safety_identifier",
    Seed: 17,
    ServiceTier: "default",
    Tools: []sdktypes.ArkWebSearchTool{
    sdktypes.ArkWebSearchTool{
        Type: "web_search",
    },
},
    Watermark: false,
}
result, err := client.VideosVolcengine.CreateApiV3ContentsGenerationsTask(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_volcengine

```go
// Volcengine Ark image generation
body := sdktypes.VolcengineImageGenerationRequest{
    Background: "transparent",
    Image: "image",
    LayerDecomposition: true,
    Model: "model",
    OptimizePromptOptions: map[string]sdktypes.ProviderJsonValue{
    "mode": "standard",
},
    OutputFormat: "png",
    Prompt: "prompt",
    ResponseFormat: "url",
    SequentialImageGeneration: "auto",
    SequentialImageGenerationOptions: map[string]sdktypes.ProviderJsonValue{
    "max_images": 1,
},
    Size: "size",
    Stream: false,
    Tools: []sdktypes.ArkWebSearchTool{
    sdktypes.ArkWebSearchTool{
        Type: "web_search",
    },
},
    Watermark: false,
}
result, err := client.ImagesVolcengine.CreateApiV3ImagesGeneration(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### images_xai

```go
// xAI Grok Imagine image edit
body := sdktypes.XaiImageEditRequest{
    AspectRatio: "1:1",
    Deferred: false,
    Image: map[string]sdktypes.ProviderJsonValue{
    "file_id": "file_id",
    "url": "url",
},
    Images: []sdktypes.XaiImageUrl{
    sdktypes.XaiImageUrl{
        FileId: "file_id",
        Url: "url",
    },
},
    Model: "model",
    N: 6,
    Output: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Prompt: "prompt",
    Resolution: "1k",
    ResponseFormat: "url",
    StorageOptions: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    User: "user",
}
result, err := client.ImagesXai.CreateV1ImagesEdit(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### videos_xai

```go
// xAI Grok Imagine video edit
body := sdktypes.XaiVideoEditRequest{
    Model: "model",
    Output: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    Prompt: "prompt",
    StorageOptions: map[string]sdktypes.ProviderJsonValue{
    "value": "value",
},
    User: "user",
    Video: map[string]sdktypes.ProviderJsonValue{
    "file_id": "file_id",
    "url": "url",
},
}
result, err := client.VideosXai.CreateV1VideosEdit(body)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

## Error Handling

```go
_, err := client.Recharge.ListBalance()
if err != nil {
    // Handle error
    fmt.Println("Error:", err)
    return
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

> Set `GO_RELEASE_TAG` (or `SDKWORK_RELEASE_TAG`) and push tag if needed.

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
