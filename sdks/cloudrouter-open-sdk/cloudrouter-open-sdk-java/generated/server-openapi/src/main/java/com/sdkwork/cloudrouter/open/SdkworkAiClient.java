package com.sdkwork.cloudrouter.open;

import com.sdkwork.common.core.Types;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.api.FilesAnthropicApi;
import com.sdkwork.cloudrouter.open.api.VideosZhipuApi;
import com.sdkwork.cloudrouter.open.api.ImagesZhipuApi;
import com.sdkwork.cloudrouter.open.api.AudioAlibabaApi;
import com.sdkwork.cloudrouter.open.api.ImagesAlibabaApi;
import com.sdkwork.cloudrouter.open.api.VideosAlibabaApi;
import com.sdkwork.cloudrouter.open.api.AudioVolcengineApi;
import com.sdkwork.cloudrouter.open.api.AudioBytedanceApi;
import com.sdkwork.cloudrouter.open.api.VideosBytedanceApi;
import com.sdkwork.cloudrouter.open.api.ImagesBytedanceApi;
import com.sdkwork.cloudrouter.open.api.VideosLumaAiApi;
import com.sdkwork.cloudrouter.open.api.VideosViduApi;
import com.sdkwork.cloudrouter.open.api.ImagesViduApi;
import com.sdkwork.cloudrouter.open.api.AudioViduApi;
import com.sdkwork.cloudrouter.open.api.VideosJimengApi;
import com.sdkwork.cloudrouter.open.api.ImagesKlingApi;
import com.sdkwork.cloudrouter.open.api.ImagesMinimaxApi;
import com.sdkwork.cloudrouter.open.api.VideosKlingApi;
import com.sdkwork.cloudrouter.open.api.VideosPixverseApi;
import com.sdkwork.cloudrouter.open.api.ImagesRunwayApi;
import com.sdkwork.cloudrouter.open.api.AssistantsApi;
import com.sdkwork.cloudrouter.open.api.AudioApi;
import com.sdkwork.cloudrouter.open.api.BatchesApi;
import com.sdkwork.cloudrouter.open.api.ChatApi;
import com.sdkwork.cloudrouter.open.api.CompletionApi;
import com.sdkwork.cloudrouter.open.api.ContainerApi;
import com.sdkwork.cloudrouter.open.api.ConversationApi;
import com.sdkwork.cloudrouter.open.api.EmbeddingsApi;
import com.sdkwork.cloudrouter.open.api.FilesApi;
import com.sdkwork.cloudrouter.open.api.Flux3VideoApi;
import com.sdkwork.cloudrouter.open.api.FluxModelApi;
import com.sdkwork.cloudrouter.open.api.GetResultApi;
import com.sdkwork.cloudrouter.open.api.ImageToVideoApi;
import com.sdkwork.cloudrouter.open.api.ImagesApi;
import com.sdkwork.cloudrouter.open.api.MessageApi;
import com.sdkwork.cloudrouter.open.api.ModelsApi;
import com.sdkwork.cloudrouter.open.api.ModerationsApi;
import com.sdkwork.cloudrouter.open.api.MusicApi;
import com.sdkwork.cloudrouter.open.api.MusicGenerationApi;
import com.sdkwork.cloudrouter.open.api.QueryApi;
import com.sdkwork.cloudrouter.open.api.RealtimeApi;
import com.sdkwork.cloudrouter.open.api.RechargeApi;
import com.sdkwork.cloudrouter.open.api.ResponsesApi;
import com.sdkwork.cloudrouter.open.api.SongApi;
import com.sdkwork.cloudrouter.open.api.SoundGenerationApi;
import com.sdkwork.cloudrouter.open.api.SystemoneApi;
import com.sdkwork.cloudrouter.open.api.T2aV2Api;
import com.sdkwork.cloudrouter.open.api.TextToSpeechApi;
import com.sdkwork.cloudrouter.open.api.TextToImageApi;
import com.sdkwork.cloudrouter.open.api.TextToVideoApi;
import com.sdkwork.cloudrouter.open.api.ThreadsApi;
import com.sdkwork.cloudrouter.open.api.ToolApi;
import com.sdkwork.cloudrouter.open.api.UploadsApi;
import com.sdkwork.cloudrouter.open.api.VectorStoresApi;
import com.sdkwork.cloudrouter.open.api.VideoGenerationApi;
import com.sdkwork.cloudrouter.open.api.VideoApi;
import com.sdkwork.cloudrouter.open.api.VoiceApi;
import com.sdkwork.cloudrouter.open.api.ResponsesGoogleApi;
import com.sdkwork.cloudrouter.open.api.FilesGoogleApi;
import com.sdkwork.cloudrouter.open.api.VideosGoogleApi;
import com.sdkwork.cloudrouter.open.api.EmbeddingsGoogleApi;
import com.sdkwork.cloudrouter.open.api.ChatGoogleApi;
import com.sdkwork.cloudrouter.open.api.ImagesGoogleApi;
import com.sdkwork.cloudrouter.open.api.AudioStabilityAiApi;
import com.sdkwork.cloudrouter.open.api.ImagesStabilityAiApi;
import com.sdkwork.cloudrouter.open.api.VideosVolcengineApi;
import com.sdkwork.cloudrouter.open.api.ImagesVolcengineApi;
import com.sdkwork.cloudrouter.open.api.ImagesXaiApi;
import com.sdkwork.cloudrouter.open.api.VideosXaiApi;

public class SdkworkAiClient {
    private final HttpClient httpClient;
    private FilesAnthropicApi filesAnthropic;
    private VideosZhipuApi videosZhipu;
    private ImagesZhipuApi imagesZhipu;
    private AudioAlibabaApi audioAlibaba;
    private ImagesAlibabaApi imagesAlibaba;
    private VideosAlibabaApi videosAlibaba;
    private AudioVolcengineApi audioVolcengine;
    private AudioBytedanceApi audioBytedance;
    private VideosBytedanceApi videosBytedance;
    private ImagesBytedanceApi imagesBytedance;
    private VideosLumaAiApi videosLumaAi;
    private VideosViduApi videosVidu;
    private ImagesViduApi imagesVidu;
    private AudioViduApi audioVidu;
    private VideosJimengApi videosJimeng;
    private ImagesKlingApi imagesKling;
    private ImagesMinimaxApi imagesMinimax;
    private VideosKlingApi videosKling;
    private VideosPixverseApi videosPixverse;
    private ImagesRunwayApi imagesRunway;
    private AssistantsApi assistants;
    private AudioApi audio;
    private BatchesApi batches;
    private ChatApi chat;
    private CompletionApi completion;
    private ContainerApi container;
    private ConversationApi conversation;
    private EmbeddingsApi embeddings;
    private FilesApi files;
    private Flux3VideoApi flux3Video;
    private FluxModelApi fluxModel;
    private GetResultApi getResult;
    private ImageToVideoApi imageToVideo;
    private ImagesApi images;
    private MessageApi message;
    private ModelsApi models;
    private ModerationsApi moderations;
    private MusicApi music;
    private MusicGenerationApi musicGeneration;
    private QueryApi query;
    private RealtimeApi realtime;
    private RechargeApi recharge;
    private ResponsesApi responses;
    private SongApi song;
    private SoundGenerationApi soundGeneration;
    private SystemoneApi systemone;
    private T2aV2Api t2aV2;
    private TextToSpeechApi textToSpeech;
    private TextToImageApi textToImage;
    private TextToVideoApi textToVideo;
    private ThreadsApi threads;
    private ToolApi tool;
    private UploadsApi uploads;
    private VectorStoresApi vectorStores;
    private VideoGenerationApi videoGeneration;
    private VideoApi video;
    private VoiceApi voice;
    private ResponsesGoogleApi responsesGoogle;
    private FilesGoogleApi filesGoogle;
    private VideosGoogleApi videosGoogle;
    private EmbeddingsGoogleApi embeddingsGoogle;
    private ChatGoogleApi chatGoogle;
    private ImagesGoogleApi imagesGoogle;
    private AudioStabilityAiApi audioStabilityAi;
    private ImagesStabilityAiApi imagesStabilityAi;
    private VideosVolcengineApi videosVolcengine;
    private ImagesVolcengineApi imagesVolcengine;
    private ImagesXaiApi imagesXai;
    private VideosXaiApi videosXai;

    public SdkworkAiClient(String baseUrl) {
        this.httpClient = new HttpClient(baseUrl);
        this.filesAnthropic = new FilesAnthropicApi(httpClient);
        this.videosZhipu = new VideosZhipuApi(httpClient);
        this.imagesZhipu = new ImagesZhipuApi(httpClient);
        this.audioAlibaba = new AudioAlibabaApi(httpClient);
        this.imagesAlibaba = new ImagesAlibabaApi(httpClient);
        this.videosAlibaba = new VideosAlibabaApi(httpClient);
        this.audioVolcengine = new AudioVolcengineApi(httpClient);
        this.audioBytedance = new AudioBytedanceApi(httpClient);
        this.videosBytedance = new VideosBytedanceApi(httpClient);
        this.imagesBytedance = new ImagesBytedanceApi(httpClient);
        this.videosLumaAi = new VideosLumaAiApi(httpClient);
        this.videosVidu = new VideosViduApi(httpClient);
        this.imagesVidu = new ImagesViduApi(httpClient);
        this.audioVidu = new AudioViduApi(httpClient);
        this.videosJimeng = new VideosJimengApi(httpClient);
        this.imagesKling = new ImagesKlingApi(httpClient);
        this.imagesMinimax = new ImagesMinimaxApi(httpClient);
        this.videosKling = new VideosKlingApi(httpClient);
        this.videosPixverse = new VideosPixverseApi(httpClient);
        this.imagesRunway = new ImagesRunwayApi(httpClient);
        this.assistants = new AssistantsApi(httpClient);
        this.audio = new AudioApi(httpClient);
        this.batches = new BatchesApi(httpClient);
        this.chat = new ChatApi(httpClient);
        this.completion = new CompletionApi(httpClient);
        this.container = new ContainerApi(httpClient);
        this.conversation = new ConversationApi(httpClient);
        this.embeddings = new EmbeddingsApi(httpClient);
        this.files = new FilesApi(httpClient);
        this.flux3Video = new Flux3VideoApi(httpClient);
        this.fluxModel = new FluxModelApi(httpClient);
        this.getResult = new GetResultApi(httpClient);
        this.imageToVideo = new ImageToVideoApi(httpClient);
        this.images = new ImagesApi(httpClient);
        this.message = new MessageApi(httpClient);
        this.models = new ModelsApi(httpClient);
        this.moderations = new ModerationsApi(httpClient);
        this.music = new MusicApi(httpClient);
        this.musicGeneration = new MusicGenerationApi(httpClient);
        this.query = new QueryApi(httpClient);
        this.realtime = new RealtimeApi(httpClient);
        this.recharge = new RechargeApi(httpClient);
        this.responses = new ResponsesApi(httpClient);
        this.song = new SongApi(httpClient);
        this.soundGeneration = new SoundGenerationApi(httpClient);
        this.systemone = new SystemoneApi(httpClient);
        this.t2aV2 = new T2aV2Api(httpClient);
        this.textToSpeech = new TextToSpeechApi(httpClient);
        this.textToImage = new TextToImageApi(httpClient);
        this.textToVideo = new TextToVideoApi(httpClient);
        this.threads = new ThreadsApi(httpClient);
        this.tool = new ToolApi(httpClient);
        this.uploads = new UploadsApi(httpClient);
        this.vectorStores = new VectorStoresApi(httpClient);
        this.videoGeneration = new VideoGenerationApi(httpClient);
        this.video = new VideoApi(httpClient);
        this.voice = new VoiceApi(httpClient);
        this.responsesGoogle = new ResponsesGoogleApi(httpClient);
        this.filesGoogle = new FilesGoogleApi(httpClient);
        this.videosGoogle = new VideosGoogleApi(httpClient);
        this.embeddingsGoogle = new EmbeddingsGoogleApi(httpClient);
        this.chatGoogle = new ChatGoogleApi(httpClient);
        this.imagesGoogle = new ImagesGoogleApi(httpClient);
        this.audioStabilityAi = new AudioStabilityAiApi(httpClient);
        this.imagesStabilityAi = new ImagesStabilityAiApi(httpClient);
        this.videosVolcengine = new VideosVolcengineApi(httpClient);
        this.imagesVolcengine = new ImagesVolcengineApi(httpClient);
        this.imagesXai = new ImagesXaiApi(httpClient);
        this.videosXai = new VideosXaiApi(httpClient);
    }

    public SdkworkAiClient(Types.SdkConfig config) {
        this.httpClient = new HttpClient(config);
        this.filesAnthropic = new FilesAnthropicApi(httpClient);
        this.videosZhipu = new VideosZhipuApi(httpClient);
        this.imagesZhipu = new ImagesZhipuApi(httpClient);
        this.audioAlibaba = new AudioAlibabaApi(httpClient);
        this.imagesAlibaba = new ImagesAlibabaApi(httpClient);
        this.videosAlibaba = new VideosAlibabaApi(httpClient);
        this.audioVolcengine = new AudioVolcengineApi(httpClient);
        this.audioBytedance = new AudioBytedanceApi(httpClient);
        this.videosBytedance = new VideosBytedanceApi(httpClient);
        this.imagesBytedance = new ImagesBytedanceApi(httpClient);
        this.videosLumaAi = new VideosLumaAiApi(httpClient);
        this.videosVidu = new VideosViduApi(httpClient);
        this.imagesVidu = new ImagesViduApi(httpClient);
        this.audioVidu = new AudioViduApi(httpClient);
        this.videosJimeng = new VideosJimengApi(httpClient);
        this.imagesKling = new ImagesKlingApi(httpClient);
        this.imagesMinimax = new ImagesMinimaxApi(httpClient);
        this.videosKling = new VideosKlingApi(httpClient);
        this.videosPixverse = new VideosPixverseApi(httpClient);
        this.imagesRunway = new ImagesRunwayApi(httpClient);
        this.assistants = new AssistantsApi(httpClient);
        this.audio = new AudioApi(httpClient);
        this.batches = new BatchesApi(httpClient);
        this.chat = new ChatApi(httpClient);
        this.completion = new CompletionApi(httpClient);
        this.container = new ContainerApi(httpClient);
        this.conversation = new ConversationApi(httpClient);
        this.embeddings = new EmbeddingsApi(httpClient);
        this.files = new FilesApi(httpClient);
        this.flux3Video = new Flux3VideoApi(httpClient);
        this.fluxModel = new FluxModelApi(httpClient);
        this.getResult = new GetResultApi(httpClient);
        this.imageToVideo = new ImageToVideoApi(httpClient);
        this.images = new ImagesApi(httpClient);
        this.message = new MessageApi(httpClient);
        this.models = new ModelsApi(httpClient);
        this.moderations = new ModerationsApi(httpClient);
        this.music = new MusicApi(httpClient);
        this.musicGeneration = new MusicGenerationApi(httpClient);
        this.query = new QueryApi(httpClient);
        this.realtime = new RealtimeApi(httpClient);
        this.recharge = new RechargeApi(httpClient);
        this.responses = new ResponsesApi(httpClient);
        this.song = new SongApi(httpClient);
        this.soundGeneration = new SoundGenerationApi(httpClient);
        this.systemone = new SystemoneApi(httpClient);
        this.t2aV2 = new T2aV2Api(httpClient);
        this.textToSpeech = new TextToSpeechApi(httpClient);
        this.textToImage = new TextToImageApi(httpClient);
        this.textToVideo = new TextToVideoApi(httpClient);
        this.threads = new ThreadsApi(httpClient);
        this.tool = new ToolApi(httpClient);
        this.uploads = new UploadsApi(httpClient);
        this.vectorStores = new VectorStoresApi(httpClient);
        this.videoGeneration = new VideoGenerationApi(httpClient);
        this.video = new VideoApi(httpClient);
        this.voice = new VoiceApi(httpClient);
        this.responsesGoogle = new ResponsesGoogleApi(httpClient);
        this.filesGoogle = new FilesGoogleApi(httpClient);
        this.videosGoogle = new VideosGoogleApi(httpClient);
        this.embeddingsGoogle = new EmbeddingsGoogleApi(httpClient);
        this.chatGoogle = new ChatGoogleApi(httpClient);
        this.imagesGoogle = new ImagesGoogleApi(httpClient);
        this.audioStabilityAi = new AudioStabilityAiApi(httpClient);
        this.imagesStabilityAi = new ImagesStabilityAiApi(httpClient);
        this.videosVolcengine = new VideosVolcengineApi(httpClient);
        this.imagesVolcengine = new ImagesVolcengineApi(httpClient);
        this.imagesXai = new ImagesXaiApi(httpClient);
        this.videosXai = new VideosXaiApi(httpClient);
    }

    public FilesAnthropicApi getFilesAnthropic() {
        return this.filesAnthropic;
    }

    public VideosZhipuApi getVideosZhipu() {
        return this.videosZhipu;
    }

    public ImagesZhipuApi getImagesZhipu() {
        return this.imagesZhipu;
    }

    public AudioAlibabaApi getAudioAlibaba() {
        return this.audioAlibaba;
    }

    public ImagesAlibabaApi getImagesAlibaba() {
        return this.imagesAlibaba;
    }

    public VideosAlibabaApi getVideosAlibaba() {
        return this.videosAlibaba;
    }

    public AudioVolcengineApi getAudioVolcengine() {
        return this.audioVolcengine;
    }

    public AudioBytedanceApi getAudioBytedance() {
        return this.audioBytedance;
    }

    public VideosBytedanceApi getVideosBytedance() {
        return this.videosBytedance;
    }

    public ImagesBytedanceApi getImagesBytedance() {
        return this.imagesBytedance;
    }

    public VideosLumaAiApi getVideosLumaAi() {
        return this.videosLumaAi;
    }

    public VideosViduApi getVideosVidu() {
        return this.videosVidu;
    }

    public ImagesViduApi getImagesVidu() {
        return this.imagesVidu;
    }

    public AudioViduApi getAudioVidu() {
        return this.audioVidu;
    }

    public VideosJimengApi getVideosJimeng() {
        return this.videosJimeng;
    }

    public ImagesKlingApi getImagesKling() {
        return this.imagesKling;
    }

    public ImagesMinimaxApi getImagesMinimax() {
        return this.imagesMinimax;
    }

    public VideosKlingApi getVideosKling() {
        return this.videosKling;
    }

    public VideosPixverseApi getVideosPixverse() {
        return this.videosPixverse;
    }

    public ImagesRunwayApi getImagesRunway() {
        return this.imagesRunway;
    }

    public AssistantsApi getAssistants() {
        return this.assistants;
    }

    public AudioApi getAudio() {
        return this.audio;
    }

    public BatchesApi getBatches() {
        return this.batches;
    }

    public ChatApi getChat() {
        return this.chat;
    }

    public CompletionApi getCompletion() {
        return this.completion;
    }

    public ContainerApi getContainer() {
        return this.container;
    }

    public ConversationApi getConversation() {
        return this.conversation;
    }

    public EmbeddingsApi getEmbeddings() {
        return this.embeddings;
    }

    public FilesApi getFiles() {
        return this.files;
    }

    public Flux3VideoApi getFlux3Video() {
        return this.flux3Video;
    }

    public FluxModelApi getFluxModel() {
        return this.fluxModel;
    }

    public GetResultApi getGetResult() {
        return this.getResult;
    }

    public ImageToVideoApi getImageToVideo() {
        return this.imageToVideo;
    }

    public ImagesApi getImages() {
        return this.images;
    }

    public MessageApi getMessage() {
        return this.message;
    }

    public ModelsApi getModels() {
        return this.models;
    }

    public ModerationsApi getModerations() {
        return this.moderations;
    }

    public MusicApi getMusic() {
        return this.music;
    }

    public MusicGenerationApi getMusicGeneration() {
        return this.musicGeneration;
    }

    public QueryApi getQuery() {
        return this.query;
    }

    public RealtimeApi getRealtime() {
        return this.realtime;
    }

    public RechargeApi getRecharge() {
        return this.recharge;
    }

    public ResponsesApi getResponses() {
        return this.responses;
    }

    public SongApi getSong() {
        return this.song;
    }

    public SoundGenerationApi getSoundGeneration() {
        return this.soundGeneration;
    }

    public SystemoneApi getSystemone() {
        return this.systemone;
    }

    public T2aV2Api getT2aV2() {
        return this.t2aV2;
    }

    public TextToSpeechApi getTextToSpeech() {
        return this.textToSpeech;
    }

    public TextToImageApi getTextToImage() {
        return this.textToImage;
    }

    public TextToVideoApi getTextToVideo() {
        return this.textToVideo;
    }

    public ThreadsApi getThreads() {
        return this.threads;
    }

    public ToolApi getTool() {
        return this.tool;
    }

    public UploadsApi getUploads() {
        return this.uploads;
    }

    public VectorStoresApi getVectorStores() {
        return this.vectorStores;
    }

    public VideoGenerationApi getVideoGeneration() {
        return this.videoGeneration;
    }

    public VideoApi getVideo() {
        return this.video;
    }

    public VoiceApi getVoice() {
        return this.voice;
    }

    public ResponsesGoogleApi getResponsesGoogle() {
        return this.responsesGoogle;
    }

    public FilesGoogleApi getFilesGoogle() {
        return this.filesGoogle;
    }

    public VideosGoogleApi getVideosGoogle() {
        return this.videosGoogle;
    }

    public EmbeddingsGoogleApi getEmbeddingsGoogle() {
        return this.embeddingsGoogle;
    }

    public ChatGoogleApi getChatGoogle() {
        return this.chatGoogle;
    }

    public ImagesGoogleApi getImagesGoogle() {
        return this.imagesGoogle;
    }

    public AudioStabilityAiApi getAudioStabilityAi() {
        return this.audioStabilityAi;
    }

    public ImagesStabilityAiApi getImagesStabilityAi() {
        return this.imagesStabilityAi;
    }

    public VideosVolcengineApi getVideosVolcengine() {
        return this.videosVolcengine;
    }

    public ImagesVolcengineApi getImagesVolcengine() {
        return this.imagesVolcengine;
    }

    public ImagesXaiApi getImagesXai() {
        return this.imagesXai;
    }

    public VideosXaiApi getVideosXai() {
        return this.videosXai;
    }

    public SdkworkAiClient setApiKey(String apiKey) {
        httpClient.setApiKey(apiKey);
        return this;
    }

    public SdkworkAiClient setAuthToken(String token) {
        httpClient.setAuthToken(token);
        return this;
    }

    public SdkworkAiClient setAccessToken(String token) {
        httpClient.setAccessToken(token);
        return this;
    }

    public SdkworkAiClient setHeader(String key, String value) {
        httpClient.setHeader(key, value);
        return this;
    }

    public HttpClient getHttpClient() {
        return httpClient;
    }
}
