import Foundation
import SDKworkCommon

public class SdkworkAiClient {
    private let httpClient: HttpClient
    public let filesAnthropic: FilesAnthropicApi
    public let videosZhipu: VideosZhipuApi
    public let imagesZhipu: ImagesZhipuApi
    public let audioAlibaba: AudioAlibabaApi
    public let imagesAlibaba: ImagesAlibabaApi
    public let videosAlibaba: VideosAlibabaApi
    public let audioVolcengine: AudioVolcengineApi
    public let audioBytedance: AudioBytedanceApi
    public let videosBytedance: VideosBytedanceApi
    public let imagesBytedance: ImagesBytedanceApi
    public let videosLumaAi: VideosLumaAiApi
    public let videosVidu: VideosViduApi
    public let imagesVidu: ImagesViduApi
    public let audioVidu: AudioViduApi
    public let videosJimeng: VideosJimengApi
    public let imagesKling: ImagesKlingApi
    public let imagesMinimax: ImagesMinimaxApi
    public let videosKling: VideosKlingApi
    public let videosPixverse: VideosPixverseApi
    public let imagesRunway: ImagesRunwayApi
    public let assistants: AssistantsApi
    public let audio: AudioApi
    public let batches: BatchesApi
    public let chat: ChatApi
    public let completion: CompletionApi
    public let container: ContainerApi
    public let conversation: ConversationApi
    public let embeddings: EmbeddingsApi
    public let files: FilesApi
    public let flux3Video: Flux3VideoApi
    public let fluxModel: FluxModelApi
    public let getResult: GetResultApi
    public let imageToVideo: ImageToVideoApi
    public let images: ImagesApi
    public let message: MessageApi
    public let models: ModelsApi
    public let moderations: ModerationsApi
    public let music: MusicApi
    public let musicGeneration: MusicGenerationApi
    public let query: QueryApi
    public let realtime: RealtimeApi
    public let recharge: RechargeApi
    public let responses: ResponsesApi
    public let song: SongApi
    public let soundGeneration: SoundGenerationApi
    public let systemone: SystemoneApi
    public let t2aV2: T2aV2Api
    public let textToSpeech: TextToSpeechApi
    public let textToImage: TextToImageApi
    public let textToVideo: TextToVideoApi
    public let threads: ThreadsApi
    public let tool: ToolApi
    public let uploads: UploadsApi
    public let vectorStores: VectorStoresApi
    public let videoGeneration: VideoGenerationApi
    public let video: VideoApi
    public let voice: VoiceApi
    public let responsesGoogle: ResponsesGoogleApi
    public let filesGoogle: FilesGoogleApi
    public let videosGoogle: VideosGoogleApi
    public let embeddingsGoogle: EmbeddingsGoogleApi
    public let chatGoogle: ChatGoogleApi
    public let imagesGoogle: ImagesGoogleApi
    public let audioStabilityAi: AudioStabilityAiApi
    public let imagesStabilityAi: ImagesStabilityAiApi
    public let videosVolcengine: VideosVolcengineApi
    public let imagesVolcengine: ImagesVolcengineApi
    public let imagesXai: ImagesXaiApi
    public let videosXai: VideosXaiApi

    public init(baseURL: String) {
        self.httpClient = HttpClient(baseURL: baseURL)
        self.filesAnthropic = FilesAnthropicApi(client: httpClient)
        self.videosZhipu = VideosZhipuApi(client: httpClient)
        self.imagesZhipu = ImagesZhipuApi(client: httpClient)
        self.audioAlibaba = AudioAlibabaApi(client: httpClient)
        self.imagesAlibaba = ImagesAlibabaApi(client: httpClient)
        self.videosAlibaba = VideosAlibabaApi(client: httpClient)
        self.audioVolcengine = AudioVolcengineApi(client: httpClient)
        self.audioBytedance = AudioBytedanceApi(client: httpClient)
        self.videosBytedance = VideosBytedanceApi(client: httpClient)
        self.imagesBytedance = ImagesBytedanceApi(client: httpClient)
        self.videosLumaAi = VideosLumaAiApi(client: httpClient)
        self.videosVidu = VideosViduApi(client: httpClient)
        self.imagesVidu = ImagesViduApi(client: httpClient)
        self.audioVidu = AudioViduApi(client: httpClient)
        self.videosJimeng = VideosJimengApi(client: httpClient)
        self.imagesKling = ImagesKlingApi(client: httpClient)
        self.imagesMinimax = ImagesMinimaxApi(client: httpClient)
        self.videosKling = VideosKlingApi(client: httpClient)
        self.videosPixverse = VideosPixverseApi(client: httpClient)
        self.imagesRunway = ImagesRunwayApi(client: httpClient)
        self.assistants = AssistantsApi(client: httpClient)
        self.audio = AudioApi(client: httpClient)
        self.batches = BatchesApi(client: httpClient)
        self.chat = ChatApi(client: httpClient)
        self.completion = CompletionApi(client: httpClient)
        self.container = ContainerApi(client: httpClient)
        self.conversation = ConversationApi(client: httpClient)
        self.embeddings = EmbeddingsApi(client: httpClient)
        self.files = FilesApi(client: httpClient)
        self.flux3Video = Flux3VideoApi(client: httpClient)
        self.fluxModel = FluxModelApi(client: httpClient)
        self.getResult = GetResultApi(client: httpClient)
        self.imageToVideo = ImageToVideoApi(client: httpClient)
        self.images = ImagesApi(client: httpClient)
        self.message = MessageApi(client: httpClient)
        self.models = ModelsApi(client: httpClient)
        self.moderations = ModerationsApi(client: httpClient)
        self.music = MusicApi(client: httpClient)
        self.musicGeneration = MusicGenerationApi(client: httpClient)
        self.query = QueryApi(client: httpClient)
        self.realtime = RealtimeApi(client: httpClient)
        self.recharge = RechargeApi(client: httpClient)
        self.responses = ResponsesApi(client: httpClient)
        self.song = SongApi(client: httpClient)
        self.soundGeneration = SoundGenerationApi(client: httpClient)
        self.systemone = SystemoneApi(client: httpClient)
        self.t2aV2 = T2aV2Api(client: httpClient)
        self.textToSpeech = TextToSpeechApi(client: httpClient)
        self.textToImage = TextToImageApi(client: httpClient)
        self.textToVideo = TextToVideoApi(client: httpClient)
        self.threads = ThreadsApi(client: httpClient)
        self.tool = ToolApi(client: httpClient)
        self.uploads = UploadsApi(client: httpClient)
        self.vectorStores = VectorStoresApi(client: httpClient)
        self.videoGeneration = VideoGenerationApi(client: httpClient)
        self.video = VideoApi(client: httpClient)
        self.voice = VoiceApi(client: httpClient)
        self.responsesGoogle = ResponsesGoogleApi(client: httpClient)
        self.filesGoogle = FilesGoogleApi(client: httpClient)
        self.videosGoogle = VideosGoogleApi(client: httpClient)
        self.embeddingsGoogle = EmbeddingsGoogleApi(client: httpClient)
        self.chatGoogle = ChatGoogleApi(client: httpClient)
        self.imagesGoogle = ImagesGoogleApi(client: httpClient)
        self.audioStabilityAi = AudioStabilityAiApi(client: httpClient)
        self.imagesStabilityAi = ImagesStabilityAiApi(client: httpClient)
        self.videosVolcengine = VideosVolcengineApi(client: httpClient)
        self.imagesVolcengine = ImagesVolcengineApi(client: httpClient)
        self.imagesXai = ImagesXaiApi(client: httpClient)
        self.videosXai = VideosXaiApi(client: httpClient)
    }

    public init(config: SdkConfig) {
        self.httpClient = HttpClient(config: config)
        self.filesAnthropic = FilesAnthropicApi(client: httpClient)
        self.videosZhipu = VideosZhipuApi(client: httpClient)
        self.imagesZhipu = ImagesZhipuApi(client: httpClient)
        self.audioAlibaba = AudioAlibabaApi(client: httpClient)
        self.imagesAlibaba = ImagesAlibabaApi(client: httpClient)
        self.videosAlibaba = VideosAlibabaApi(client: httpClient)
        self.audioVolcengine = AudioVolcengineApi(client: httpClient)
        self.audioBytedance = AudioBytedanceApi(client: httpClient)
        self.videosBytedance = VideosBytedanceApi(client: httpClient)
        self.imagesBytedance = ImagesBytedanceApi(client: httpClient)
        self.videosLumaAi = VideosLumaAiApi(client: httpClient)
        self.videosVidu = VideosViduApi(client: httpClient)
        self.imagesVidu = ImagesViduApi(client: httpClient)
        self.audioVidu = AudioViduApi(client: httpClient)
        self.videosJimeng = VideosJimengApi(client: httpClient)
        self.imagesKling = ImagesKlingApi(client: httpClient)
        self.imagesMinimax = ImagesMinimaxApi(client: httpClient)
        self.videosKling = VideosKlingApi(client: httpClient)
        self.videosPixverse = VideosPixverseApi(client: httpClient)
        self.imagesRunway = ImagesRunwayApi(client: httpClient)
        self.assistants = AssistantsApi(client: httpClient)
        self.audio = AudioApi(client: httpClient)
        self.batches = BatchesApi(client: httpClient)
        self.chat = ChatApi(client: httpClient)
        self.completion = CompletionApi(client: httpClient)
        self.container = ContainerApi(client: httpClient)
        self.conversation = ConversationApi(client: httpClient)
        self.embeddings = EmbeddingsApi(client: httpClient)
        self.files = FilesApi(client: httpClient)
        self.flux3Video = Flux3VideoApi(client: httpClient)
        self.fluxModel = FluxModelApi(client: httpClient)
        self.getResult = GetResultApi(client: httpClient)
        self.imageToVideo = ImageToVideoApi(client: httpClient)
        self.images = ImagesApi(client: httpClient)
        self.message = MessageApi(client: httpClient)
        self.models = ModelsApi(client: httpClient)
        self.moderations = ModerationsApi(client: httpClient)
        self.music = MusicApi(client: httpClient)
        self.musicGeneration = MusicGenerationApi(client: httpClient)
        self.query = QueryApi(client: httpClient)
        self.realtime = RealtimeApi(client: httpClient)
        self.recharge = RechargeApi(client: httpClient)
        self.responses = ResponsesApi(client: httpClient)
        self.song = SongApi(client: httpClient)
        self.soundGeneration = SoundGenerationApi(client: httpClient)
        self.systemone = SystemoneApi(client: httpClient)
        self.t2aV2 = T2aV2Api(client: httpClient)
        self.textToSpeech = TextToSpeechApi(client: httpClient)
        self.textToImage = TextToImageApi(client: httpClient)
        self.textToVideo = TextToVideoApi(client: httpClient)
        self.threads = ThreadsApi(client: httpClient)
        self.tool = ToolApi(client: httpClient)
        self.uploads = UploadsApi(client: httpClient)
        self.vectorStores = VectorStoresApi(client: httpClient)
        self.videoGeneration = VideoGenerationApi(client: httpClient)
        self.video = VideoApi(client: httpClient)
        self.voice = VoiceApi(client: httpClient)
        self.responsesGoogle = ResponsesGoogleApi(client: httpClient)
        self.filesGoogle = FilesGoogleApi(client: httpClient)
        self.videosGoogle = VideosGoogleApi(client: httpClient)
        self.embeddingsGoogle = EmbeddingsGoogleApi(client: httpClient)
        self.chatGoogle = ChatGoogleApi(client: httpClient)
        self.imagesGoogle = ImagesGoogleApi(client: httpClient)
        self.audioStabilityAi = AudioStabilityAiApi(client: httpClient)
        self.imagesStabilityAi = ImagesStabilityAiApi(client: httpClient)
        self.videosVolcengine = VideosVolcengineApi(client: httpClient)
        self.imagesVolcengine = ImagesVolcengineApi(client: httpClient)
        self.imagesXai = ImagesXaiApi(client: httpClient)
        self.videosXai = VideosXaiApi(client: httpClient)
    }

    public func setApiKey(_ apiKey: String) -> SdkworkAiClient {
        httpClient.setApiKey(apiKey)
        return self
    }

    public func setAuthToken(_ token: String) -> SdkworkAiClient {
        httpClient.setAuthToken(token)
        return self
    }

    public func setAccessToken(_ token: String) -> SdkworkAiClient {
        httpClient.setAccessToken(token)
        return self
    }

    public func setHeader(_ key: String, value: String) -> SdkworkAiClient {
        httpClient.setHeader(key, value: value)
        return self
    }
}
