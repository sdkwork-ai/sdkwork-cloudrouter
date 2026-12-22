using System;
using SDKwork.Common.Core;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;
using Sdkwork.CloudRouter.Open.Api;

namespace Sdkwork.CloudRouter.Open
{
    public class SdkworkAiClient
    {
        private readonly SdkHttpClient _httpClient;

        public FilesAnthropicApi FilesAnthropic { get; }
        public VideosZhipuApi VideosZhipu { get; }
        public ImagesZhipuApi ImagesZhipu { get; }
        public AudioAlibabaApi AudioAlibaba { get; }
        public ImagesAlibabaApi ImagesAlibaba { get; }
        public VideosAlibabaApi VideosAlibaba { get; }
        public AudioVolcengineApi AudioVolcengine { get; }
        public AudioBytedanceApi AudioBytedance { get; }
        public VideosBytedanceApi VideosBytedance { get; }
        public ImagesBytedanceApi ImagesBytedance { get; }
        public VideosLumaAiApi VideosLumaAi { get; }
        public VideosViduApi VideosVidu { get; }
        public ImagesViduApi ImagesVidu { get; }
        public AudioViduApi AudioVidu { get; }
        public VideosJimengApi VideosJimeng { get; }
        public ImagesKlingApi ImagesKling { get; }
        public ImagesMinimaxApi ImagesMinimax { get; }
        public VideosKlingApi VideosKling { get; }
        public VideosPixverseApi VideosPixverse { get; }
        public ImagesRunwayApi ImagesRunway { get; }
        public AssistantsApi Assistants { get; }
        public AudioApi Audio { get; }
        public BatchesApi Batches { get; }
        public ChatApi Chat { get; }
        public CompletionApi Completion { get; }
        public ContainerApi Container { get; }
        public ConversationApi Conversation { get; }
        public EmbeddingsApi Embeddings { get; }
        public FilesApi Files { get; }
        public Flux3VideoApi Flux3Video { get; }
        public FluxModelApi FluxModel { get; }
        public GetResultApi GetResult { get; }
        public ImageToVideoApi ImageToVideo { get; }
        public ImagesApi Images { get; }
        public MessageApi Message { get; }
        public ModelsApi Models { get; }
        public ModerationsApi Moderations { get; }
        public MusicApi Music { get; }
        public MusicGenerationApi MusicGeneration { get; }
        public QueryApi Query { get; }
        public RealtimeApi Realtime { get; }
        public RechargeApi Recharge { get; }
        public ResponsesApi Responses { get; }
        public SongApi Song { get; }
        public SoundGenerationApi SoundGeneration { get; }
        public SystemoneApi Systemone { get; }
        public T2aV2Api T2aV2 { get; }
        public TextToSpeechApi TextToSpeech { get; }
        public TextToImageApi TextToImage { get; }
        public TextToVideoApi TextToVideo { get; }
        public ThreadsApi Threads { get; }
        public ToolApi Tool { get; }
        public UploadsApi Uploads { get; }
        public VectorStoresApi VectorStores { get; }
        public VideoGenerationApi VideoGeneration { get; }
        public VideoApi Video { get; }
        public VoiceApi Voice { get; }
        public ResponsesGoogleApi ResponsesGoogle { get; }
        public FilesGoogleApi FilesGoogle { get; }
        public VideosGoogleApi VideosGoogle { get; }
        public EmbeddingsGoogleApi EmbeddingsGoogle { get; }
        public ChatGoogleApi ChatGoogle { get; }
        public ImagesGoogleApi ImagesGoogle { get; }
        public AudioStabilityAiApi AudioStabilityAi { get; }
        public ImagesStabilityAiApi ImagesStabilityAi { get; }
        public VideosVolcengineApi VideosVolcengine { get; }
        public ImagesVolcengineApi ImagesVolcengine { get; }
        public ImagesXaiApi ImagesXai { get; }
        public VideosXaiApi VideosXai { get; }

        public SdkworkAiClient(string baseUrl)
        {
            _httpClient = new SdkHttpClient(baseUrl);
            FilesAnthropic = new FilesAnthropicApi(_httpClient);
            VideosZhipu = new VideosZhipuApi(_httpClient);
            ImagesZhipu = new ImagesZhipuApi(_httpClient);
            AudioAlibaba = new AudioAlibabaApi(_httpClient);
            ImagesAlibaba = new ImagesAlibabaApi(_httpClient);
            VideosAlibaba = new VideosAlibabaApi(_httpClient);
            AudioVolcengine = new AudioVolcengineApi(_httpClient);
            AudioBytedance = new AudioBytedanceApi(_httpClient);
            VideosBytedance = new VideosBytedanceApi(_httpClient);
            ImagesBytedance = new ImagesBytedanceApi(_httpClient);
            VideosLumaAi = new VideosLumaAiApi(_httpClient);
            VideosVidu = new VideosViduApi(_httpClient);
            ImagesVidu = new ImagesViduApi(_httpClient);
            AudioVidu = new AudioViduApi(_httpClient);
            VideosJimeng = new VideosJimengApi(_httpClient);
            ImagesKling = new ImagesKlingApi(_httpClient);
            ImagesMinimax = new ImagesMinimaxApi(_httpClient);
            VideosKling = new VideosKlingApi(_httpClient);
            VideosPixverse = new VideosPixverseApi(_httpClient);
            ImagesRunway = new ImagesRunwayApi(_httpClient);
            Assistants = new AssistantsApi(_httpClient);
            Audio = new AudioApi(_httpClient);
            Batches = new BatchesApi(_httpClient);
            Chat = new ChatApi(_httpClient);
            Completion = new CompletionApi(_httpClient);
            Container = new ContainerApi(_httpClient);
            Conversation = new ConversationApi(_httpClient);
            Embeddings = new EmbeddingsApi(_httpClient);
            Files = new FilesApi(_httpClient);
            Flux3Video = new Flux3VideoApi(_httpClient);
            FluxModel = new FluxModelApi(_httpClient);
            GetResult = new GetResultApi(_httpClient);
            ImageToVideo = new ImageToVideoApi(_httpClient);
            Images = new ImagesApi(_httpClient);
            Message = new MessageApi(_httpClient);
            Models = new ModelsApi(_httpClient);
            Moderations = new ModerationsApi(_httpClient);
            Music = new MusicApi(_httpClient);
            MusicGeneration = new MusicGenerationApi(_httpClient);
            Query = new QueryApi(_httpClient);
            Realtime = new RealtimeApi(_httpClient);
            Recharge = new RechargeApi(_httpClient);
            Responses = new ResponsesApi(_httpClient);
            Song = new SongApi(_httpClient);
            SoundGeneration = new SoundGenerationApi(_httpClient);
            Systemone = new SystemoneApi(_httpClient);
            T2aV2 = new T2aV2Api(_httpClient);
            TextToSpeech = new TextToSpeechApi(_httpClient);
            TextToImage = new TextToImageApi(_httpClient);
            TextToVideo = new TextToVideoApi(_httpClient);
            Threads = new ThreadsApi(_httpClient);
            Tool = new ToolApi(_httpClient);
            Uploads = new UploadsApi(_httpClient);
            VectorStores = new VectorStoresApi(_httpClient);
            VideoGeneration = new VideoGenerationApi(_httpClient);
            Video = new VideoApi(_httpClient);
            Voice = new VoiceApi(_httpClient);
            ResponsesGoogle = new ResponsesGoogleApi(_httpClient);
            FilesGoogle = new FilesGoogleApi(_httpClient);
            VideosGoogle = new VideosGoogleApi(_httpClient);
            EmbeddingsGoogle = new EmbeddingsGoogleApi(_httpClient);
            ChatGoogle = new ChatGoogleApi(_httpClient);
            ImagesGoogle = new ImagesGoogleApi(_httpClient);
            AudioStabilityAi = new AudioStabilityAiApi(_httpClient);
            ImagesStabilityAi = new ImagesStabilityAiApi(_httpClient);
            VideosVolcengine = new VideosVolcengineApi(_httpClient);
            ImagesVolcengine = new ImagesVolcengineApi(_httpClient);
            ImagesXai = new ImagesXaiApi(_httpClient);
            VideosXai = new VideosXaiApi(_httpClient);
        }

        public SdkworkAiClient(SdkConfig config)
        {
            _httpClient = new SdkHttpClient(config);
            FilesAnthropic = new FilesAnthropicApi(_httpClient);
            VideosZhipu = new VideosZhipuApi(_httpClient);
            ImagesZhipu = new ImagesZhipuApi(_httpClient);
            AudioAlibaba = new AudioAlibabaApi(_httpClient);
            ImagesAlibaba = new ImagesAlibabaApi(_httpClient);
            VideosAlibaba = new VideosAlibabaApi(_httpClient);
            AudioVolcengine = new AudioVolcengineApi(_httpClient);
            AudioBytedance = new AudioBytedanceApi(_httpClient);
            VideosBytedance = new VideosBytedanceApi(_httpClient);
            ImagesBytedance = new ImagesBytedanceApi(_httpClient);
            VideosLumaAi = new VideosLumaAiApi(_httpClient);
            VideosVidu = new VideosViduApi(_httpClient);
            ImagesVidu = new ImagesViduApi(_httpClient);
            AudioVidu = new AudioViduApi(_httpClient);
            VideosJimeng = new VideosJimengApi(_httpClient);
            ImagesKling = new ImagesKlingApi(_httpClient);
            ImagesMinimax = new ImagesMinimaxApi(_httpClient);
            VideosKling = new VideosKlingApi(_httpClient);
            VideosPixverse = new VideosPixverseApi(_httpClient);
            ImagesRunway = new ImagesRunwayApi(_httpClient);
            Assistants = new AssistantsApi(_httpClient);
            Audio = new AudioApi(_httpClient);
            Batches = new BatchesApi(_httpClient);
            Chat = new ChatApi(_httpClient);
            Completion = new CompletionApi(_httpClient);
            Container = new ContainerApi(_httpClient);
            Conversation = new ConversationApi(_httpClient);
            Embeddings = new EmbeddingsApi(_httpClient);
            Files = new FilesApi(_httpClient);
            Flux3Video = new Flux3VideoApi(_httpClient);
            FluxModel = new FluxModelApi(_httpClient);
            GetResult = new GetResultApi(_httpClient);
            ImageToVideo = new ImageToVideoApi(_httpClient);
            Images = new ImagesApi(_httpClient);
            Message = new MessageApi(_httpClient);
            Models = new ModelsApi(_httpClient);
            Moderations = new ModerationsApi(_httpClient);
            Music = new MusicApi(_httpClient);
            MusicGeneration = new MusicGenerationApi(_httpClient);
            Query = new QueryApi(_httpClient);
            Realtime = new RealtimeApi(_httpClient);
            Recharge = new RechargeApi(_httpClient);
            Responses = new ResponsesApi(_httpClient);
            Song = new SongApi(_httpClient);
            SoundGeneration = new SoundGenerationApi(_httpClient);
            Systemone = new SystemoneApi(_httpClient);
            T2aV2 = new T2aV2Api(_httpClient);
            TextToSpeech = new TextToSpeechApi(_httpClient);
            TextToImage = new TextToImageApi(_httpClient);
            TextToVideo = new TextToVideoApi(_httpClient);
            Threads = new ThreadsApi(_httpClient);
            Tool = new ToolApi(_httpClient);
            Uploads = new UploadsApi(_httpClient);
            VectorStores = new VectorStoresApi(_httpClient);
            VideoGeneration = new VideoGenerationApi(_httpClient);
            Video = new VideoApi(_httpClient);
            Voice = new VoiceApi(_httpClient);
            ResponsesGoogle = new ResponsesGoogleApi(_httpClient);
            FilesGoogle = new FilesGoogleApi(_httpClient);
            VideosGoogle = new VideosGoogleApi(_httpClient);
            EmbeddingsGoogle = new EmbeddingsGoogleApi(_httpClient);
            ChatGoogle = new ChatGoogleApi(_httpClient);
            ImagesGoogle = new ImagesGoogleApi(_httpClient);
            AudioStabilityAi = new AudioStabilityAiApi(_httpClient);
            ImagesStabilityAi = new ImagesStabilityAiApi(_httpClient);
            VideosVolcengine = new VideosVolcengineApi(_httpClient);
            ImagesVolcengine = new ImagesVolcengineApi(_httpClient);
            ImagesXai = new ImagesXaiApi(_httpClient);
            VideosXai = new VideosXaiApi(_httpClient);
        }

        public SdkworkAiClient SetApiKey(string apiKey)
        {
            _httpClient.SetApiKey(apiKey);
            return this;
        }

        public SdkworkAiClient SetAuthToken(string token)
        {
            _httpClient.SetAuthToken(token);
            return this;
        }

        public SdkworkAiClient SetAccessToken(string token)
        {
            _httpClient.SetAccessToken(token);
            return this;
        }

        public SdkworkAiClient SetHeader(string key, string value)
        {
            _httpClient.SetHeader(key, value);
            return this;
        }
    }
}
