import { HttpClient, createHttpClient } from './http/client';
import type { SdkworkAiConfig } from './types/common';
import type { AuthTokenManager } from '@sdkwork/sdk-common';

import { FilesAnthropicApi, createFilesAnthropicApi } from './api/files-anthropic';
import { VideosZhipuApi, createVideosZhipuApi } from './api/videos-zhipu';
import { ImagesZhipuApi, createImagesZhipuApi } from './api/images-zhipu';
import { AudioAlibabaApi, createAudioAlibabaApi } from './api/audio-alibaba';
import { ImagesAlibabaApi, createImagesAlibabaApi } from './api/images-alibaba';
import { VideosAlibabaApi, createVideosAlibabaApi } from './api/videos-alibaba';
import { AudioVolcengineApi, createAudioVolcengineApi } from './api/audio-volcengine';
import { AudioBytedanceApi, createAudioBytedanceApi } from './api/audio-bytedance';
import { VideosBytedanceApi, createVideosBytedanceApi } from './api/videos-bytedance';
import { ImagesBytedanceApi, createImagesBytedanceApi } from './api/images-bytedance';
import { VideosLumaAiApi, createVideosLumaAiApi } from './api/videos-luma-ai';
import { VideosViduApi, createVideosViduApi } from './api/videos-vidu';
import { ImagesViduApi, createImagesViduApi } from './api/images-vidu';
import { AudioViduApi, createAudioViduApi } from './api/audio-vidu';
import { VideosJimengApi, createVideosJimengApi } from './api/videos-jimeng';
import { ImagesKlingApi, createImagesKlingApi } from './api/images-kling';
import { ImagesMinimaxApi, createImagesMinimaxApi } from './api/images-minimax';
import { VideosKlingApi, createVideosKlingApi } from './api/videos-kling';
import { VideosPixverseApi, createVideosPixverseApi } from './api/videos-pixverse';
import { ImagesRunwayApi, createImagesRunwayApi } from './api/images-runway';
import { AssistantsApi, createAssistantsApi } from './api/assistants';
import { AudioApi, createAudioApi } from './api/audio';
import { BatchesApi, createBatchesApi } from './api/batches';
import { ChatApi, createChatApi } from './api/chat';
import { CompletionApi, createCompletionApi } from './api/completion';
import { ContainerApi, createContainerApi } from './api/container';
import { ConversationApi, createConversationApi } from './api/conversation';
import { EmbeddingsApi, createEmbeddingsApi } from './api/embeddings';
import { FilesApi, createFilesApi } from './api/files';
import { Flux3VideoApi, createFlux3VideoApi } from './api/flux-3-video';
import { FluxModelApi, createFluxModelApi } from './api/flux-model';
import { GetResultApi, createGetResultApi } from './api/get-result';
import { ImageToVideoApi, createImageToVideoApi } from './api/image-to-video';
import { ImagesApi, createImagesApi } from './api/images';
import { MessageApi, createMessageApi } from './api/message';
import { ModelsApi, createModelsApi } from './api/models';
import { ModerationsApi, createModerationsApi } from './api/moderations';
import { MusicApi, createMusicApi } from './api/music';
import { MusicGenerationApi, createMusicGenerationApi } from './api/music-generation';
import { QueryApi, createQueryApi } from './api/query';
import { RealtimeApi, createRealtimeApi } from './api/realtime';
import { RechargeApi, createRechargeApi } from './api/recharge';
import { ResponsesApi, createResponsesApi } from './api/responses';
import { SongApi, createSongApi } from './api/song';
import { SoundGenerationApi, createSoundGenerationApi } from './api/sound-generation';
import { SystemoneApi, createSystemoneApi } from './api/systemone';
import { T2aV2Api, createT2aV2Api } from './api/t2a-v2';
import { TextToSpeechApi, createTextToSpeechApi } from './api/text-to-speech';
import { TextToImageApi, createTextToImageApi } from './api/text-to-image';
import { TextToVideoApi, createTextToVideoApi } from './api/text-to-video';
import { ThreadsApi, createThreadsApi } from './api/threads';
import { ToolApi, createToolApi } from './api/tool';
import { UploadsApi, createUploadsApi } from './api/uploads';
import { VectorStoresApi, createVectorStoresApi } from './api/vector-stores';
import { VideoGenerationApi, createVideoGenerationApi } from './api/video-generation';
import { VideoApi, createVideoApi } from './api/video';
import { VoiceApi, createVoiceApi } from './api/voice';
import { ResponsesGoogleApi, createResponsesGoogleApi } from './api/responses-google';
import { FilesGoogleApi, createFilesGoogleApi } from './api/files-google';
import { VideosGoogleApi, createVideosGoogleApi } from './api/videos-google';
import { EmbeddingsGoogleApi, createEmbeddingsGoogleApi } from './api/embeddings-google';
import { ChatGoogleApi, createChatGoogleApi } from './api/chat-google';
import { ImagesGoogleApi, createImagesGoogleApi } from './api/images-google';
import { AudioStabilityAiApi, createAudioStabilityAiApi } from './api/audio-stability-ai';
import { ImagesStabilityAiApi, createImagesStabilityAiApi } from './api/images-stability-ai';
import { VideosVolcengineApi, createVideosVolcengineApi } from './api/videos-volcengine';
import { ImagesVolcengineApi, createImagesVolcengineApi } from './api/images-volcengine';
import { ImagesXaiApi, createImagesXaiApi } from './api/images-xai';
import { VideosXaiApi, createVideosXaiApi } from './api/videos-xai';

export class SdkworkAiClient {
  private httpClient: HttpClient;

  public readonly filesAnthropic: FilesAnthropicApi;
  public readonly videosZhipu: VideosZhipuApi;
  public readonly imagesZhipu: ImagesZhipuApi;
  public readonly audioAlibaba: AudioAlibabaApi;
  public readonly imagesAlibaba: ImagesAlibabaApi;
  public readonly videosAlibaba: VideosAlibabaApi;
  public readonly audioVolcengine: AudioVolcengineApi;
  public readonly audioBytedance: AudioBytedanceApi;
  public readonly videosBytedance: VideosBytedanceApi;
  public readonly imagesBytedance: ImagesBytedanceApi;
  public readonly videosLumaAi: VideosLumaAiApi;
  public readonly videosVidu: VideosViduApi;
  public readonly imagesVidu: ImagesViduApi;
  public readonly audioVidu: AudioViduApi;
  public readonly videosJimeng: VideosJimengApi;
  public readonly imagesKling: ImagesKlingApi;
  public readonly imagesMinimax: ImagesMinimaxApi;
  public readonly videosKling: VideosKlingApi;
  public readonly videosPixverse: VideosPixverseApi;
  public readonly imagesRunway: ImagesRunwayApi;
  public readonly assistants: AssistantsApi;
  public readonly audio: AudioApi;
  public readonly batches: BatchesApi;
  public readonly chat: ChatApi;
  public readonly completion: CompletionApi;
  public readonly container: ContainerApi;
  public readonly conversation: ConversationApi;
  public readonly embeddings: EmbeddingsApi;
  public readonly files: FilesApi;
  public readonly flux3Video: Flux3VideoApi;
  public readonly fluxModel: FluxModelApi;
  public readonly getResult: GetResultApi;
  public readonly imageToVideo: ImageToVideoApi;
  public readonly images: ImagesApi;
  public readonly message: MessageApi;
  public readonly models: ModelsApi;
  public readonly moderations: ModerationsApi;
  public readonly music: MusicApi;
  public readonly musicGeneration: MusicGenerationApi;
  public readonly query: QueryApi;
  public readonly realtime: RealtimeApi;
  public readonly recharge: RechargeApi;
  public readonly responses: ResponsesApi;
  public readonly song: SongApi;
  public readonly soundGeneration: SoundGenerationApi;
  public readonly systemone: SystemoneApi;
  public readonly t2aV2: T2aV2Api;
  public readonly textToSpeech: TextToSpeechApi;
  public readonly textToImage: TextToImageApi;
  public readonly textToVideo: TextToVideoApi;
  public readonly threads: ThreadsApi;
  public readonly tool: ToolApi;
  public readonly uploads: UploadsApi;
  public readonly vectorStores: VectorStoresApi;
  public readonly videoGeneration: VideoGenerationApi;
  public readonly video: VideoApi;
  public readonly voice: VoiceApi;
  public readonly responsesGoogle: ResponsesGoogleApi;
  public readonly filesGoogle: FilesGoogleApi;
  public readonly videosGoogle: VideosGoogleApi;
  public readonly embeddingsGoogle: EmbeddingsGoogleApi;
  public readonly chatGoogle: ChatGoogleApi;
  public readonly imagesGoogle: ImagesGoogleApi;
  public readonly audioStabilityAi: AudioStabilityAiApi;
  public readonly imagesStabilityAi: ImagesStabilityAiApi;
  public readonly videosVolcengine: VideosVolcengineApi;
  public readonly imagesVolcengine: ImagesVolcengineApi;
  public readonly imagesXai: ImagesXaiApi;
  public readonly videosXai: VideosXaiApi;

  constructor(config: SdkworkAiConfig) {
    this.httpClient = createHttpClient(config);
    this.filesAnthropic = createFilesAnthropicApi(this.httpClient);

    this.videosZhipu = createVideosZhipuApi(this.httpClient);

    this.imagesZhipu = createImagesZhipuApi(this.httpClient);

    this.audioAlibaba = createAudioAlibabaApi(this.httpClient);

    this.imagesAlibaba = createImagesAlibabaApi(this.httpClient);

    this.videosAlibaba = createVideosAlibabaApi(this.httpClient);

    this.audioVolcengine = createAudioVolcengineApi(this.httpClient);

    this.audioBytedance = createAudioBytedanceApi(this.httpClient);

    this.videosBytedance = createVideosBytedanceApi(this.httpClient);

    this.imagesBytedance = createImagesBytedanceApi(this.httpClient);

    this.videosLumaAi = createVideosLumaAiApi(this.httpClient);

    this.videosVidu = createVideosViduApi(this.httpClient);

    this.imagesVidu = createImagesViduApi(this.httpClient);

    this.audioVidu = createAudioViduApi(this.httpClient);

    this.videosJimeng = createVideosJimengApi(this.httpClient);

    this.imagesKling = createImagesKlingApi(this.httpClient);

    this.imagesMinimax = createImagesMinimaxApi(this.httpClient);

    this.videosKling = createVideosKlingApi(this.httpClient);

    this.videosPixverse = createVideosPixverseApi(this.httpClient);

    this.imagesRunway = createImagesRunwayApi(this.httpClient);

    this.assistants = createAssistantsApi(this.httpClient);

    this.audio = createAudioApi(this.httpClient);

    this.batches = createBatchesApi(this.httpClient);

    this.chat = createChatApi(this.httpClient);

    this.completion = createCompletionApi(this.httpClient);

    this.container = createContainerApi(this.httpClient);

    this.conversation = createConversationApi(this.httpClient);

    this.embeddings = createEmbeddingsApi(this.httpClient);

    this.files = createFilesApi(this.httpClient);

    this.flux3Video = createFlux3VideoApi(this.httpClient);

    this.fluxModel = createFluxModelApi(this.httpClient);

    this.getResult = createGetResultApi(this.httpClient);

    this.imageToVideo = createImageToVideoApi(this.httpClient);

    this.images = createImagesApi(this.httpClient);

    this.message = createMessageApi(this.httpClient);

    this.models = createModelsApi(this.httpClient);

    this.moderations = createModerationsApi(this.httpClient);

    this.music = createMusicApi(this.httpClient);

    this.musicGeneration = createMusicGenerationApi(this.httpClient);

    this.query = createQueryApi(this.httpClient);

    this.realtime = createRealtimeApi(this.httpClient);

    this.recharge = createRechargeApi(this.httpClient);

    this.responses = createResponsesApi(this.httpClient);

    this.song = createSongApi(this.httpClient);

    this.soundGeneration = createSoundGenerationApi(this.httpClient);

    this.systemone = createSystemoneApi(this.httpClient);

    this.t2aV2 = createT2aV2Api(this.httpClient);

    this.textToSpeech = createTextToSpeechApi(this.httpClient);

    this.textToImage = createTextToImageApi(this.httpClient);

    this.textToVideo = createTextToVideoApi(this.httpClient);

    this.threads = createThreadsApi(this.httpClient);

    this.tool = createToolApi(this.httpClient);

    this.uploads = createUploadsApi(this.httpClient);

    this.vectorStores = createVectorStoresApi(this.httpClient);

    this.videoGeneration = createVideoGenerationApi(this.httpClient);

    this.video = createVideoApi(this.httpClient);

    this.voice = createVoiceApi(this.httpClient);

    this.responsesGoogle = createResponsesGoogleApi(this.httpClient);

    this.filesGoogle = createFilesGoogleApi(this.httpClient);

    this.videosGoogle = createVideosGoogleApi(this.httpClient);

    this.embeddingsGoogle = createEmbeddingsGoogleApi(this.httpClient);

    this.chatGoogle = createChatGoogleApi(this.httpClient);

    this.imagesGoogle = createImagesGoogleApi(this.httpClient);

    this.audioStabilityAi = createAudioStabilityAiApi(this.httpClient);

    this.imagesStabilityAi = createImagesStabilityAiApi(this.httpClient);

    this.videosVolcengine = createVideosVolcengineApi(this.httpClient);

    this.imagesVolcengine = createImagesVolcengineApi(this.httpClient);

    this.imagesXai = createImagesXaiApi(this.httpClient);

    this.videosXai = createVideosXaiApi(this.httpClient);
  }

  setApiKey(apiKey: string): this {
    this.httpClient.setApiKey(apiKey);
    return this;
  }

  setAuthToken(token: string): this {
    this.httpClient.setAuthToken(token);
    return this;
  }

  setAccessToken(token: string): this {
    this.httpClient.setAccessToken(token);
    return this;
  }

  setTokenManager(manager: AuthTokenManager): this {
    this.httpClient.setTokenManager(manager);
    return this;
  }

  get http(): HttpClient {
    return this.httpClient;
  }
}

export function createClient(config: SdkworkAiConfig): SdkworkAiClient {
  return new SdkworkAiClient(config);
}

export default SdkworkAiClient;
