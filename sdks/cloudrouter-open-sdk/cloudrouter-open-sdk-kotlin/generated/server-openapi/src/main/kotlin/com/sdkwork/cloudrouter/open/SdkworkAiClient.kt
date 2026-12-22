package com.sdkwork.cloudrouter.open

import com.sdkwork.common.core.SdkConfig
import com.sdkwork.cloudrouter.open.http.HttpClient
import com.sdkwork.cloudrouter.open.api.FilesAnthropicApi
import com.sdkwork.cloudrouter.open.api.VideosZhipuApi
import com.sdkwork.cloudrouter.open.api.ImagesZhipuApi
import com.sdkwork.cloudrouter.open.api.AudioAlibabaApi
import com.sdkwork.cloudrouter.open.api.ImagesAlibabaApi
import com.sdkwork.cloudrouter.open.api.VideosAlibabaApi
import com.sdkwork.cloudrouter.open.api.AudioVolcengineApi
import com.sdkwork.cloudrouter.open.api.AudioBytedanceApi
import com.sdkwork.cloudrouter.open.api.VideosBytedanceApi
import com.sdkwork.cloudrouter.open.api.ImagesBytedanceApi
import com.sdkwork.cloudrouter.open.api.VideosLumaAiApi
import com.sdkwork.cloudrouter.open.api.VideosViduApi
import com.sdkwork.cloudrouter.open.api.ImagesViduApi
import com.sdkwork.cloudrouter.open.api.AudioViduApi
import com.sdkwork.cloudrouter.open.api.VideosJimengApi
import com.sdkwork.cloudrouter.open.api.ImagesKlingApi
import com.sdkwork.cloudrouter.open.api.ImagesMinimaxApi
import com.sdkwork.cloudrouter.open.api.VideosKlingApi
import com.sdkwork.cloudrouter.open.api.VideosPixverseApi
import com.sdkwork.cloudrouter.open.api.ImagesRunwayApi
import com.sdkwork.cloudrouter.open.api.AssistantsApi
import com.sdkwork.cloudrouter.open.api.AudioApi
import com.sdkwork.cloudrouter.open.api.BatchesApi
import com.sdkwork.cloudrouter.open.api.ChatApi
import com.sdkwork.cloudrouter.open.api.CompletionApi
import com.sdkwork.cloudrouter.open.api.ContainerApi
import com.sdkwork.cloudrouter.open.api.ConversationApi
import com.sdkwork.cloudrouter.open.api.EmbeddingsApi
import com.sdkwork.cloudrouter.open.api.FilesApi
import com.sdkwork.cloudrouter.open.api.Flux3VideoApi
import com.sdkwork.cloudrouter.open.api.FluxModelApi
import com.sdkwork.cloudrouter.open.api.GetResultApi
import com.sdkwork.cloudrouter.open.api.ImageToVideoApi
import com.sdkwork.cloudrouter.open.api.ImagesApi
import com.sdkwork.cloudrouter.open.api.MessageApi
import com.sdkwork.cloudrouter.open.api.ModelsApi
import com.sdkwork.cloudrouter.open.api.ModerationsApi
import com.sdkwork.cloudrouter.open.api.MusicApi
import com.sdkwork.cloudrouter.open.api.MusicGenerationApi
import com.sdkwork.cloudrouter.open.api.QueryApi
import com.sdkwork.cloudrouter.open.api.RealtimeApi
import com.sdkwork.cloudrouter.open.api.RechargeApi
import com.sdkwork.cloudrouter.open.api.ResponsesApi
import com.sdkwork.cloudrouter.open.api.SongApi
import com.sdkwork.cloudrouter.open.api.SoundGenerationApi
import com.sdkwork.cloudrouter.open.api.SystemoneApi
import com.sdkwork.cloudrouter.open.api.T2aV2Api
import com.sdkwork.cloudrouter.open.api.TextToSpeechApi
import com.sdkwork.cloudrouter.open.api.TextToImageApi
import com.sdkwork.cloudrouter.open.api.TextToVideoApi
import com.sdkwork.cloudrouter.open.api.ThreadsApi
import com.sdkwork.cloudrouter.open.api.ToolApi
import com.sdkwork.cloudrouter.open.api.UploadsApi
import com.sdkwork.cloudrouter.open.api.VectorStoresApi
import com.sdkwork.cloudrouter.open.api.VideoGenerationApi
import com.sdkwork.cloudrouter.open.api.VideoApi
import com.sdkwork.cloudrouter.open.api.VoiceApi
import com.sdkwork.cloudrouter.open.api.ResponsesGoogleApi
import com.sdkwork.cloudrouter.open.api.FilesGoogleApi
import com.sdkwork.cloudrouter.open.api.VideosGoogleApi
import com.sdkwork.cloudrouter.open.api.EmbeddingsGoogleApi
import com.sdkwork.cloudrouter.open.api.ChatGoogleApi
import com.sdkwork.cloudrouter.open.api.ImagesGoogleApi
import com.sdkwork.cloudrouter.open.api.AudioStabilityAiApi
import com.sdkwork.cloudrouter.open.api.ImagesStabilityAiApi
import com.sdkwork.cloudrouter.open.api.VideosVolcengineApi
import com.sdkwork.cloudrouter.open.api.ImagesVolcengineApi
import com.sdkwork.cloudrouter.open.api.ImagesXaiApi
import com.sdkwork.cloudrouter.open.api.VideosXaiApi

open class SdkworkAiClient {
    private val httpClient: HttpClient

    lateinit var filesAnthropic: FilesAnthropicApi
    lateinit var videosZhipu: VideosZhipuApi
    lateinit var imagesZhipu: ImagesZhipuApi
    lateinit var audioAlibaba: AudioAlibabaApi
    lateinit var imagesAlibaba: ImagesAlibabaApi
    lateinit var videosAlibaba: VideosAlibabaApi
    lateinit var audioVolcengine: AudioVolcengineApi
    lateinit var audioBytedance: AudioBytedanceApi
    lateinit var videosBytedance: VideosBytedanceApi
    lateinit var imagesBytedance: ImagesBytedanceApi
    lateinit var videosLumaAi: VideosLumaAiApi
    lateinit var videosVidu: VideosViduApi
    lateinit var imagesVidu: ImagesViduApi
    lateinit var audioVidu: AudioViduApi
    lateinit var videosJimeng: VideosJimengApi
    lateinit var imagesKling: ImagesKlingApi
    lateinit var imagesMinimax: ImagesMinimaxApi
    lateinit var videosKling: VideosKlingApi
    lateinit var videosPixverse: VideosPixverseApi
    lateinit var imagesRunway: ImagesRunwayApi
    lateinit var assistants: AssistantsApi
    lateinit var audio: AudioApi
    lateinit var batches: BatchesApi
    lateinit var chat: ChatApi
    lateinit var completion: CompletionApi
    lateinit var container: ContainerApi
    lateinit var conversation: ConversationApi
    lateinit var embeddings: EmbeddingsApi
    lateinit var files: FilesApi
    lateinit var flux3Video: Flux3VideoApi
    lateinit var fluxModel: FluxModelApi
    lateinit var getResult: GetResultApi
    lateinit var imageToVideo: ImageToVideoApi
    lateinit var images: ImagesApi
    lateinit var message: MessageApi
    lateinit var models: ModelsApi
    lateinit var moderations: ModerationsApi
    lateinit var music: MusicApi
    lateinit var musicGeneration: MusicGenerationApi
    lateinit var query: QueryApi
    lateinit var realtime: RealtimeApi
    lateinit var recharge: RechargeApi
    lateinit var responses: ResponsesApi
    lateinit var song: SongApi
    lateinit var soundGeneration: SoundGenerationApi
    lateinit var systemone: SystemoneApi
    lateinit var t2aV2: T2aV2Api
    lateinit var textToSpeech: TextToSpeechApi
    lateinit var textToImage: TextToImageApi
    lateinit var textToVideo: TextToVideoApi
    lateinit var threads: ThreadsApi
    lateinit var tool: ToolApi
    lateinit var uploads: UploadsApi
    lateinit var vectorStores: VectorStoresApi
    lateinit var videoGeneration: VideoGenerationApi
    lateinit var video: VideoApi
    lateinit var voice: VoiceApi
    lateinit var responsesGoogle: ResponsesGoogleApi
    lateinit var filesGoogle: FilesGoogleApi
    lateinit var videosGoogle: VideosGoogleApi
    lateinit var embeddingsGoogle: EmbeddingsGoogleApi
    lateinit var chatGoogle: ChatGoogleApi
    lateinit var imagesGoogle: ImagesGoogleApi
    lateinit var audioStabilityAi: AudioStabilityAiApi
    lateinit var imagesStabilityAi: ImagesStabilityAiApi
    lateinit var videosVolcengine: VideosVolcengineApi
    lateinit var imagesVolcengine: ImagesVolcengineApi
    lateinit var imagesXai: ImagesXaiApi
    lateinit var videosXai: VideosXaiApi

    constructor(baseUrl: String) {
        this.httpClient = HttpClient(baseUrl)
        filesAnthropic = FilesAnthropicApi(httpClient)
        videosZhipu = VideosZhipuApi(httpClient)
        imagesZhipu = ImagesZhipuApi(httpClient)
        audioAlibaba = AudioAlibabaApi(httpClient)
        imagesAlibaba = ImagesAlibabaApi(httpClient)
        videosAlibaba = VideosAlibabaApi(httpClient)
        audioVolcengine = AudioVolcengineApi(httpClient)
        audioBytedance = AudioBytedanceApi(httpClient)
        videosBytedance = VideosBytedanceApi(httpClient)
        imagesBytedance = ImagesBytedanceApi(httpClient)
        videosLumaAi = VideosLumaAiApi(httpClient)
        videosVidu = VideosViduApi(httpClient)
        imagesVidu = ImagesViduApi(httpClient)
        audioVidu = AudioViduApi(httpClient)
        videosJimeng = VideosJimengApi(httpClient)
        imagesKling = ImagesKlingApi(httpClient)
        imagesMinimax = ImagesMinimaxApi(httpClient)
        videosKling = VideosKlingApi(httpClient)
        videosPixverse = VideosPixverseApi(httpClient)
        imagesRunway = ImagesRunwayApi(httpClient)
        assistants = AssistantsApi(httpClient)
        audio = AudioApi(httpClient)
        batches = BatchesApi(httpClient)
        chat = ChatApi(httpClient)
        completion = CompletionApi(httpClient)
        container = ContainerApi(httpClient)
        conversation = ConversationApi(httpClient)
        embeddings = EmbeddingsApi(httpClient)
        files = FilesApi(httpClient)
        flux3Video = Flux3VideoApi(httpClient)
        fluxModel = FluxModelApi(httpClient)
        getResult = GetResultApi(httpClient)
        imageToVideo = ImageToVideoApi(httpClient)
        images = ImagesApi(httpClient)
        message = MessageApi(httpClient)
        models = ModelsApi(httpClient)
        moderations = ModerationsApi(httpClient)
        music = MusicApi(httpClient)
        musicGeneration = MusicGenerationApi(httpClient)
        query = QueryApi(httpClient)
        realtime = RealtimeApi(httpClient)
        recharge = RechargeApi(httpClient)
        responses = ResponsesApi(httpClient)
        song = SongApi(httpClient)
        soundGeneration = SoundGenerationApi(httpClient)
        systemone = SystemoneApi(httpClient)
        t2aV2 = T2aV2Api(httpClient)
        textToSpeech = TextToSpeechApi(httpClient)
        textToImage = TextToImageApi(httpClient)
        textToVideo = TextToVideoApi(httpClient)
        threads = ThreadsApi(httpClient)
        tool = ToolApi(httpClient)
        uploads = UploadsApi(httpClient)
        vectorStores = VectorStoresApi(httpClient)
        videoGeneration = VideoGenerationApi(httpClient)
        video = VideoApi(httpClient)
        voice = VoiceApi(httpClient)
        responsesGoogle = ResponsesGoogleApi(httpClient)
        filesGoogle = FilesGoogleApi(httpClient)
        videosGoogle = VideosGoogleApi(httpClient)
        embeddingsGoogle = EmbeddingsGoogleApi(httpClient)
        chatGoogle = ChatGoogleApi(httpClient)
        imagesGoogle = ImagesGoogleApi(httpClient)
        audioStabilityAi = AudioStabilityAiApi(httpClient)
        imagesStabilityAi = ImagesStabilityAiApi(httpClient)
        videosVolcengine = VideosVolcengineApi(httpClient)
        imagesVolcengine = ImagesVolcengineApi(httpClient)
        imagesXai = ImagesXaiApi(httpClient)
        videosXai = VideosXaiApi(httpClient)
    }

    constructor(config: SdkConfig) {
        this.httpClient = HttpClient(config)
        filesAnthropic = FilesAnthropicApi(httpClient)
        videosZhipu = VideosZhipuApi(httpClient)
        imagesZhipu = ImagesZhipuApi(httpClient)
        audioAlibaba = AudioAlibabaApi(httpClient)
        imagesAlibaba = ImagesAlibabaApi(httpClient)
        videosAlibaba = VideosAlibabaApi(httpClient)
        audioVolcengine = AudioVolcengineApi(httpClient)
        audioBytedance = AudioBytedanceApi(httpClient)
        videosBytedance = VideosBytedanceApi(httpClient)
        imagesBytedance = ImagesBytedanceApi(httpClient)
        videosLumaAi = VideosLumaAiApi(httpClient)
        videosVidu = VideosViduApi(httpClient)
        imagesVidu = ImagesViduApi(httpClient)
        audioVidu = AudioViduApi(httpClient)
        videosJimeng = VideosJimengApi(httpClient)
        imagesKling = ImagesKlingApi(httpClient)
        imagesMinimax = ImagesMinimaxApi(httpClient)
        videosKling = VideosKlingApi(httpClient)
        videosPixverse = VideosPixverseApi(httpClient)
        imagesRunway = ImagesRunwayApi(httpClient)
        assistants = AssistantsApi(httpClient)
        audio = AudioApi(httpClient)
        batches = BatchesApi(httpClient)
        chat = ChatApi(httpClient)
        completion = CompletionApi(httpClient)
        container = ContainerApi(httpClient)
        conversation = ConversationApi(httpClient)
        embeddings = EmbeddingsApi(httpClient)
        files = FilesApi(httpClient)
        flux3Video = Flux3VideoApi(httpClient)
        fluxModel = FluxModelApi(httpClient)
        getResult = GetResultApi(httpClient)
        imageToVideo = ImageToVideoApi(httpClient)
        images = ImagesApi(httpClient)
        message = MessageApi(httpClient)
        models = ModelsApi(httpClient)
        moderations = ModerationsApi(httpClient)
        music = MusicApi(httpClient)
        musicGeneration = MusicGenerationApi(httpClient)
        query = QueryApi(httpClient)
        realtime = RealtimeApi(httpClient)
        recharge = RechargeApi(httpClient)
        responses = ResponsesApi(httpClient)
        song = SongApi(httpClient)
        soundGeneration = SoundGenerationApi(httpClient)
        systemone = SystemoneApi(httpClient)
        t2aV2 = T2aV2Api(httpClient)
        textToSpeech = TextToSpeechApi(httpClient)
        textToImage = TextToImageApi(httpClient)
        textToVideo = TextToVideoApi(httpClient)
        threads = ThreadsApi(httpClient)
        tool = ToolApi(httpClient)
        uploads = UploadsApi(httpClient)
        vectorStores = VectorStoresApi(httpClient)
        videoGeneration = VideoGenerationApi(httpClient)
        video = VideoApi(httpClient)
        voice = VoiceApi(httpClient)
        responsesGoogle = ResponsesGoogleApi(httpClient)
        filesGoogle = FilesGoogleApi(httpClient)
        videosGoogle = VideosGoogleApi(httpClient)
        embeddingsGoogle = EmbeddingsGoogleApi(httpClient)
        chatGoogle = ChatGoogleApi(httpClient)
        imagesGoogle = ImagesGoogleApi(httpClient)
        audioStabilityAi = AudioStabilityAiApi(httpClient)
        imagesStabilityAi = ImagesStabilityAiApi(httpClient)
        videosVolcengine = VideosVolcengineApi(httpClient)
        imagesVolcengine = ImagesVolcengineApi(httpClient)
        imagesXai = ImagesXaiApi(httpClient)
        videosXai = VideosXaiApi(httpClient)
    }

    fun setApiKey(apiKey: String): SdkworkAiClient {
        httpClient.setApiKey(apiKey)
        return this
    }

    fun setAuthToken(token: String): SdkworkAiClient {
        httpClient.setAuthToken(token)
        return this
    }

    fun setAccessToken(token: String): SdkworkAiClient {
        httpClient.setAccessToken(token)
        return this
    }

    fun setHeader(key: String, value: String): SdkworkAiClient {
        httpClient.setHeader(key, value)
        return this
    }
}
