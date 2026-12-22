import 'package:sdkwork_common_flutter/sdkwork_common_flutter.dart';
import 'src/http/client.dart';
import 'src/api/files_anthropic.dart';
import 'src/api/videos_zhipu.dart';
import 'src/api/images_zhipu.dart';
import 'src/api/audio_alibaba.dart';
import 'src/api/images_alibaba.dart';
import 'src/api/videos_alibaba.dart';
import 'src/api/audio_volcengine.dart';
import 'src/api/audio_bytedance.dart';
import 'src/api/videos_bytedance.dart';
import 'src/api/images_bytedance.dart';
import 'src/api/videos_luma_ai.dart';
import 'src/api/videos_vidu.dart';
import 'src/api/images_vidu.dart';
import 'src/api/audio_vidu.dart';
import 'src/api/videos_jimeng.dart';
import 'src/api/images_kling.dart';
import 'src/api/images_minimax.dart';
import 'src/api/videos_kling.dart';
import 'src/api/videos_pixverse.dart';
import 'src/api/images_runway.dart';
import 'src/api/assistants.dart';
import 'src/api/audio.dart';
import 'src/api/batches.dart';
import 'src/api/chat.dart';
import 'src/api/completion.dart';
import 'src/api/container.dart';
import 'src/api/conversation.dart';
import 'src/api/embeddings.dart';
import 'src/api/files.dart';
import 'src/api/flux3video.dart';
import 'src/api/flux_model.dart';
import 'src/api/get_result.dart';
import 'src/api/image_to_video.dart';
import 'src/api/images.dart';
import 'src/api/message.dart';
import 'src/api/models.dart';
import 'src/api/moderations.dart';
import 'src/api/music.dart';
import 'src/api/music_generation.dart';
import 'src/api/query.dart';
import 'src/api/realtime.dart';
import 'src/api/recharge.dart';
import 'src/api/responses.dart';
import 'src/api/song.dart';
import 'src/api/sound_generation.dart';
import 'src/api/systemone.dart';
import 'src/api/t2a_v2.dart';
import 'src/api/text_to_speech.dart';
import 'src/api/text_to_image.dart';
import 'src/api/text_to_video.dart';
import 'src/api/threads.dart';
import 'src/api/tool.dart';
import 'src/api/uploads.dart';
import 'src/api/vector_stores.dart';
import 'src/api/video_generation.dart';
import 'src/api/video.dart';
import 'src/api/voice.dart';
import 'src/api/responses_google.dart';
import 'src/api/files_google.dart';
import 'src/api/videos_google.dart';
import 'src/api/embeddings_google.dart';
import 'src/api/chat_google.dart';
import 'src/api/images_google.dart';
import 'src/api/audio_stability_ai.dart';
import 'src/api/images_stability_ai.dart';
import 'src/api/videos_volcengine.dart';
import 'src/api/images_volcengine.dart';
import 'src/api/images_xai.dart';
import 'src/api/videos_xai.dart';

class SdkworkAiClient {
  final HttpClient _httpClient;

  late final FilesAnthropicApi filesAnthropic;
  late final VideosZhipuApi videosZhipu;
  late final ImagesZhipuApi imagesZhipu;
  late final AudioAlibabaApi audioAlibaba;
  late final ImagesAlibabaApi imagesAlibaba;
  late final VideosAlibabaApi videosAlibaba;
  late final AudioVolcengineApi audioVolcengine;
  late final AudioBytedanceApi audioBytedance;
  late final VideosBytedanceApi videosBytedance;
  late final ImagesBytedanceApi imagesBytedance;
  late final VideosLumaAiApi videosLumaAi;
  late final VideosViduApi videosVidu;
  late final ImagesViduApi imagesVidu;
  late final AudioViduApi audioVidu;
  late final VideosJimengApi videosJimeng;
  late final ImagesKlingApi imagesKling;
  late final ImagesMinimaxApi imagesMinimax;
  late final VideosKlingApi videosKling;
  late final VideosPixverseApi videosPixverse;
  late final ImagesRunwayApi imagesRunway;
  late final AssistantsApi assistants;
  late final AudioApi audio;
  late final BatchesApi batches;
  late final ChatApi chat;
  late final CompletionApi completion;
  late final ContainerApi container;
  late final ConversationApi conversation;
  late final EmbeddingsApi embeddings;
  late final FilesApi files;
  late final Flux3VideoApi flux3Video;
  late final FluxModelApi fluxModel;
  late final GetResultApi getResult;
  late final ImageToVideoApi imageToVideo;
  late final ImagesApi images;
  late final MessageApi message;
  late final ModelsApi models;
  late final ModerationsApi moderations;
  late final MusicApi music;
  late final MusicGenerationApi musicGeneration;
  late final QueryApi query;
  late final RealtimeApi realtime;
  late final RechargeApi recharge;
  late final ResponsesApi responses;
  late final SongApi song;
  late final SoundGenerationApi soundGeneration;
  late final SystemoneApi systemone;
  late final T2aV2Api t2aV2;
  late final TextToSpeechApi textToSpeech;
  late final TextToImageApi textToImage;
  late final TextToVideoApi textToVideo;
  late final ThreadsApi threads;
  late final ToolApi tool;
  late final UploadsApi uploads;
  late final VectorStoresApi vectorStores;
  late final VideoGenerationApi videoGeneration;
  late final VideoApi video;
  late final VoiceApi voice;
  late final ResponsesGoogleApi responsesGoogle;
  late final FilesGoogleApi filesGoogle;
  late final VideosGoogleApi videosGoogle;
  late final EmbeddingsGoogleApi embeddingsGoogle;
  late final ChatGoogleApi chatGoogle;
  late final ImagesGoogleApi imagesGoogle;
  late final AudioStabilityAiApi audioStabilityAi;
  late final ImagesStabilityAiApi imagesStabilityAi;
  late final VideosVolcengineApi videosVolcengine;
  late final ImagesVolcengineApi imagesVolcengine;
  late final ImagesXaiApi imagesXai;
  late final VideosXaiApi videosXai;

  SdkworkAiClient({
    required SdkConfig config,
  }) : _httpClient = HttpClient(config: config) {
    filesAnthropic = FilesAnthropicApi(_httpClient);
    videosZhipu = VideosZhipuApi(_httpClient);
    imagesZhipu = ImagesZhipuApi(_httpClient);
    audioAlibaba = AudioAlibabaApi(_httpClient);
    imagesAlibaba = ImagesAlibabaApi(_httpClient);
    videosAlibaba = VideosAlibabaApi(_httpClient);
    audioVolcengine = AudioVolcengineApi(_httpClient);
    audioBytedance = AudioBytedanceApi(_httpClient);
    videosBytedance = VideosBytedanceApi(_httpClient);
    imagesBytedance = ImagesBytedanceApi(_httpClient);
    videosLumaAi = VideosLumaAiApi(_httpClient);
    videosVidu = VideosViduApi(_httpClient);
    imagesVidu = ImagesViduApi(_httpClient);
    audioVidu = AudioViduApi(_httpClient);
    videosJimeng = VideosJimengApi(_httpClient);
    imagesKling = ImagesKlingApi(_httpClient);
    imagesMinimax = ImagesMinimaxApi(_httpClient);
    videosKling = VideosKlingApi(_httpClient);
    videosPixverse = VideosPixverseApi(_httpClient);
    imagesRunway = ImagesRunwayApi(_httpClient);
    assistants = AssistantsApi(_httpClient);
    audio = AudioApi(_httpClient);
    batches = BatchesApi(_httpClient);
    chat = ChatApi(_httpClient);
    completion = CompletionApi(_httpClient);
    container = ContainerApi(_httpClient);
    conversation = ConversationApi(_httpClient);
    embeddings = EmbeddingsApi(_httpClient);
    files = FilesApi(_httpClient);
    flux3Video = Flux3VideoApi(_httpClient);
    fluxModel = FluxModelApi(_httpClient);
    getResult = GetResultApi(_httpClient);
    imageToVideo = ImageToVideoApi(_httpClient);
    images = ImagesApi(_httpClient);
    message = MessageApi(_httpClient);
    models = ModelsApi(_httpClient);
    moderations = ModerationsApi(_httpClient);
    music = MusicApi(_httpClient);
    musicGeneration = MusicGenerationApi(_httpClient);
    query = QueryApi(_httpClient);
    realtime = RealtimeApi(_httpClient);
    recharge = RechargeApi(_httpClient);
    responses = ResponsesApi(_httpClient);
    song = SongApi(_httpClient);
    soundGeneration = SoundGenerationApi(_httpClient);
    systemone = SystemoneApi(_httpClient);
    t2aV2 = T2aV2Api(_httpClient);
    textToSpeech = TextToSpeechApi(_httpClient);
    textToImage = TextToImageApi(_httpClient);
    textToVideo = TextToVideoApi(_httpClient);
    threads = ThreadsApi(_httpClient);
    tool = ToolApi(_httpClient);
    uploads = UploadsApi(_httpClient);
    vectorStores = VectorStoresApi(_httpClient);
    videoGeneration = VideoGenerationApi(_httpClient);
    video = VideoApi(_httpClient);
    voice = VoiceApi(_httpClient);
    responsesGoogle = ResponsesGoogleApi(_httpClient);
    filesGoogle = FilesGoogleApi(_httpClient);
    videosGoogle = VideosGoogleApi(_httpClient);
    embeddingsGoogle = EmbeddingsGoogleApi(_httpClient);
    chatGoogle = ChatGoogleApi(_httpClient);
    imagesGoogle = ImagesGoogleApi(_httpClient);
    audioStabilityAi = AudioStabilityAiApi(_httpClient);
    imagesStabilityAi = ImagesStabilityAiApi(_httpClient);
    videosVolcengine = VideosVolcengineApi(_httpClient);
    imagesVolcengine = ImagesVolcengineApi(_httpClient);
    imagesXai = ImagesXaiApi(_httpClient);
    videosXai = VideosXaiApi(_httpClient);
  }

  factory SdkworkAiClient.withBaseUrl({
    required String baseUrl,
    String? apiKey,
    String? authToken,
    String? accessToken,
    String apiKeyHeader = 'Authorization',
    bool apiKeyAsBearer = true,
    Map<String, String>? headers,
    int timeout = 30000,
  }) {
    return SdkworkAiClient(
      config: SdkConfig(
        baseUrl: baseUrl,
        timeout: timeout,
        headers: headers ?? const {},
        apiKey: apiKey,
        apiKeyHeader: apiKeyHeader,
        apiKeyAsBearer: apiKeyAsBearer,
        authToken: authToken,
        accessToken: accessToken,
      ),
    );
  }

  void setApiKey(String apiKey) {
    _httpClient.setApiKey(apiKey);
  }

  void setAuthToken(String token) {
    _httpClient.setAuthToken(token);
  }

  void setAccessToken(String token) {
    _httpClient.setAccessToken(token);
  }

  void setHeader(String key, String value) {
    _httpClient.setHeader(key, value);
  }
}
