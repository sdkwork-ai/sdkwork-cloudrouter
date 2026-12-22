package ai

import (
    "github.com/sdkwork/cloudrouter-open-sdk/api"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type SdkworkAiClient struct {
    http *sdkhttp.Client
    FilesAnthropic *api.FilesAnthropicApi
    VideosZhipu *api.VideosZhipuApi
    ImagesZhipu *api.ImagesZhipuApi
    AudioAlibaba *api.AudioAlibabaApi
    ImagesAlibaba *api.ImagesAlibabaApi
    VideosAlibaba *api.VideosAlibabaApi
    AudioVolcengine *api.AudioVolcengineApi
    AudioBytedance *api.AudioBytedanceApi
    VideosBytedance *api.VideosBytedanceApi
    ImagesBytedance *api.ImagesBytedanceApi
    VideosLumaAi *api.VideosLumaAiApi
    VideosVidu *api.VideosViduApi
    ImagesVidu *api.ImagesViduApi
    AudioVidu *api.AudioViduApi
    VideosJimeng *api.VideosJimengApi
    ImagesKling *api.ImagesKlingApi
    ImagesMinimax *api.ImagesMinimaxApi
    VideosKling *api.VideosKlingApi
    VideosPixverse *api.VideosPixverseApi
    ImagesRunway *api.ImagesRunwayApi
    Assistants *api.AssistantsApi
    Audio *api.AudioApi
    Batches *api.BatchesApi
    Chat *api.ChatApi
    Completion *api.CompletionApi
    Container *api.ContainerApi
    Conversation *api.ConversationApi
    Embeddings *api.EmbeddingsApi
    Files *api.FilesApi
    Flux3Video *api.Flux3VideoApi
    FluxModel *api.FluxModelApi
    GetResult *api.GetResultApi
    ImageToVideo *api.ImageToVideoApi
    Images *api.ImagesApi
    Message *api.MessageApi
    Models *api.ModelsApi
    Moderations *api.ModerationsApi
    Music *api.MusicApi
    MusicGeneration *api.MusicGenerationApi
    Query *api.QueryApi
    Realtime *api.RealtimeApi
    Recharge *api.RechargeApi
    Responses *api.ResponsesApi
    Song *api.SongApi
    SoundGeneration *api.SoundGenerationApi
    Systemone *api.SystemoneApi
    T2aV2 *api.T2aV2Api
    TextToSpeech *api.TextToSpeechApi
    TextToImage *api.TextToImageApi
    TextToVideo *api.TextToVideoApi
    Threads *api.ThreadsApi
    Tool *api.ToolApi
    Uploads *api.UploadsApi
    VectorStores *api.VectorStoresApi
    VideoGeneration *api.VideoGenerationApi
    Video *api.VideoApi
    Voice *api.VoiceApi
    ResponsesGoogle *api.ResponsesGoogleApi
    FilesGoogle *api.FilesGoogleApi
    VideosGoogle *api.VideosGoogleApi
    EmbeddingsGoogle *api.EmbeddingsGoogleApi
    ChatGoogle *api.ChatGoogleApi
    ImagesGoogle *api.ImagesGoogleApi
    AudioStabilityAi *api.AudioStabilityAiApi
    ImagesStabilityAi *api.ImagesStabilityAiApi
    VideosVolcengine *api.VideosVolcengineApi
    ImagesVolcengine *api.ImagesVolcengineApi
    ImagesXai *api.ImagesXaiApi
    VideosXai *api.VideosXaiApi
}

func NewSdkworkAiClient(baseURL string) *SdkworkAiClient {
    cfg := sdkhttp.NewDefaultConfig(baseURL)
    return NewSdkworkAiClientWithConfig(cfg)
}

func NewSdkworkAiClientWithConfig(config sdkhttp.Config) *SdkworkAiClient {
    client := sdkhttp.NewClient(config)
    return &SdkworkAiClient{
        http: client,
        FilesAnthropic: api.NewFilesAnthropicApi(client),
        VideosZhipu: api.NewVideosZhipuApi(client),
        ImagesZhipu: api.NewImagesZhipuApi(client),
        AudioAlibaba: api.NewAudioAlibabaApi(client),
        ImagesAlibaba: api.NewImagesAlibabaApi(client),
        VideosAlibaba: api.NewVideosAlibabaApi(client),
        AudioVolcengine: api.NewAudioVolcengineApi(client),
        AudioBytedance: api.NewAudioBytedanceApi(client),
        VideosBytedance: api.NewVideosBytedanceApi(client),
        ImagesBytedance: api.NewImagesBytedanceApi(client),
        VideosLumaAi: api.NewVideosLumaAiApi(client),
        VideosVidu: api.NewVideosViduApi(client),
        ImagesVidu: api.NewImagesViduApi(client),
        AudioVidu: api.NewAudioViduApi(client),
        VideosJimeng: api.NewVideosJimengApi(client),
        ImagesKling: api.NewImagesKlingApi(client),
        ImagesMinimax: api.NewImagesMinimaxApi(client),
        VideosKling: api.NewVideosKlingApi(client),
        VideosPixverse: api.NewVideosPixverseApi(client),
        ImagesRunway: api.NewImagesRunwayApi(client),
        Assistants: api.NewAssistantsApi(client),
        Audio: api.NewAudioApi(client),
        Batches: api.NewBatchesApi(client),
        Chat: api.NewChatApi(client),
        Completion: api.NewCompletionApi(client),
        Container: api.NewContainerApi(client),
        Conversation: api.NewConversationApi(client),
        Embeddings: api.NewEmbeddingsApi(client),
        Files: api.NewFilesApi(client),
        Flux3Video: api.NewFlux3VideoApi(client),
        FluxModel: api.NewFluxModelApi(client),
        GetResult: api.NewGetResultApi(client),
        ImageToVideo: api.NewImageToVideoApi(client),
        Images: api.NewImagesApi(client),
        Message: api.NewMessageApi(client),
        Models: api.NewModelsApi(client),
        Moderations: api.NewModerationsApi(client),
        Music: api.NewMusicApi(client),
        MusicGeneration: api.NewMusicGenerationApi(client),
        Query: api.NewQueryApi(client),
        Realtime: api.NewRealtimeApi(client),
        Recharge: api.NewRechargeApi(client),
        Responses: api.NewResponsesApi(client),
        Song: api.NewSongApi(client),
        SoundGeneration: api.NewSoundGenerationApi(client),
        Systemone: api.NewSystemoneApi(client),
        T2aV2: api.NewT2aV2Api(client),
        TextToSpeech: api.NewTextToSpeechApi(client),
        TextToImage: api.NewTextToImageApi(client),
        TextToVideo: api.NewTextToVideoApi(client),
        Threads: api.NewThreadsApi(client),
        Tool: api.NewToolApi(client),
        Uploads: api.NewUploadsApi(client),
        VectorStores: api.NewVectorStoresApi(client),
        VideoGeneration: api.NewVideoGenerationApi(client),
        Video: api.NewVideoApi(client),
        Voice: api.NewVoiceApi(client),
        ResponsesGoogle: api.NewResponsesGoogleApi(client),
        FilesGoogle: api.NewFilesGoogleApi(client),
        VideosGoogle: api.NewVideosGoogleApi(client),
        EmbeddingsGoogle: api.NewEmbeddingsGoogleApi(client),
        ChatGoogle: api.NewChatGoogleApi(client),
        ImagesGoogle: api.NewImagesGoogleApi(client),
        AudioStabilityAi: api.NewAudioStabilityAiApi(client),
        ImagesStabilityAi: api.NewImagesStabilityAiApi(client),
        VideosVolcengine: api.NewVideosVolcengineApi(client),
        ImagesVolcengine: api.NewImagesVolcengineApi(client),
        ImagesXai: api.NewImagesXaiApi(client),
        VideosXai: api.NewVideosXaiApi(client),
    }
}

func (c *SdkworkAiClient) SetApiKey(apiKey string) *SdkworkAiClient {
    c.http.SetApiKey(apiKey)
    return c
}

func (c *SdkworkAiClient) SetAuthToken(token string) *SdkworkAiClient {
    c.http.SetAuthToken(token)
    return c
}

func (c *SdkworkAiClient) SetAccessToken(token string) *SdkworkAiClient {
    c.http.SetAccessToken(token)
    return c
}

func (c *SdkworkAiClient) SetHeader(key string, value string) *SdkworkAiClient {
    c.http.SetHeader(key, value)
    return c
}

func (c *SdkworkAiClient) Http() *sdkhttp.Client {
    return c.http
}
