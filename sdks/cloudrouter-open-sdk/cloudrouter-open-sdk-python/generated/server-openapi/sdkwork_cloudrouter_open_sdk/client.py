from .http_client import HttpClient, SdkConfig
from .api.files_anthropic import FilesAnthropicApi
from .api.videos_zhipu import VideosZhipuApi
from .api.images_zhipu import ImagesZhipuApi
from .api.audio_alibaba import AudioAlibabaApi
from .api.images_alibaba import ImagesAlibabaApi
from .api.videos_alibaba import VideosAlibabaApi
from .api.audio_volcengine import AudioVolcengineApi
from .api.audio_bytedance import AudioBytedanceApi
from .api.videos_bytedance import VideosBytedanceApi
from .api.images_bytedance import ImagesBytedanceApi
from .api.videos_luma_ai import VideosLumaAiApi
from .api.videos_vidu import VideosViduApi
from .api.images_vidu import ImagesViduApi
from .api.audio_vidu import AudioViduApi
from .api.videos_jimeng import VideosJimengApi
from .api.images_kling import ImagesKlingApi
from .api.images_minimax import ImagesMinimaxApi
from .api.videos_kling import VideosKlingApi
from .api.videos_pixverse import VideosPixverseApi
from .api.images_runway import ImagesRunwayApi
from .api.assistants import AssistantsApi
from .api.audio import AudioApi
from .api.batches import BatchesApi
from .api.chat import ChatApi
from .api.completion import CompletionApi
from .api.container import ContainerApi
from .api.conversation import ConversationApi
from .api.embeddings import EmbeddingsApi
from .api.files import FilesApi
from .api.flux3video import Flux3VideoApi
from .api.flux_model import FluxModelApi
from .api.get_result import GetResultApi
from .api.image_to_video import ImageToVideoApi
from .api.images import ImagesApi
from .api.message import MessageApi
from .api.models import ModelsApi
from .api.moderations import ModerationsApi
from .api.music import MusicApi
from .api.music_generation import MusicGenerationApi
from .api.query import QueryApi
from .api.realtime import RealtimeApi
from .api.recharge import RechargeApi
from .api.responses import ResponsesApi
from .api.song import SongApi
from .api.sound_generation import SoundGenerationApi
from .api.systemone import SystemoneApi
from .api.t2a_v2 import T2aV2Api
from .api.text_to_speech import TextToSpeechApi
from .api.text_to_image import TextToImageApi
from .api.text_to_video import TextToVideoApi
from .api.threads import ThreadsApi
from .api.tool import ToolApi
from .api.uploads import UploadsApi
from .api.vector_stores import VectorStoresApi
from .api.video_generation import VideoGenerationApi
from .api.video import VideoApi
from .api.voice import VoiceApi
from .api.responses_google import ResponsesGoogleApi
from .api.files_google import FilesGoogleApi
from .api.videos_google import VideosGoogleApi
from .api.embeddings_google import EmbeddingsGoogleApi
from .api.chat_google import ChatGoogleApi
from .api.images_google import ImagesGoogleApi
from .api.audio_stability_ai import AudioStabilityAiApi
from .api.images_stability_ai import ImagesStabilityAiApi
from .api.videos_volcengine import VideosVolcengineApi
from .api.images_volcengine import ImagesVolcengineApi
from .api.images_xai import ImagesXaiApi
from .api.videos_xai import VideosXaiApi


class SdkworkAiClient:
    """cloudrouter-open-sdk SDK Client."""

    def __init__(self, config: SdkConfig):
        self._client = HttpClient(config)
        self.files_anthropic: FilesAnthropicApi
        self.videos_zhipu: VideosZhipuApi
        self.images_zhipu: ImagesZhipuApi
        self.audio_alibaba: AudioAlibabaApi
        self.images_alibaba: ImagesAlibabaApi
        self.videos_alibaba: VideosAlibabaApi
        self.audio_volcengine: AudioVolcengineApi
        self.audio_bytedance: AudioBytedanceApi
        self.videos_bytedance: VideosBytedanceApi
        self.images_bytedance: ImagesBytedanceApi
        self.videos_luma_ai: VideosLumaAiApi
        self.videos_vidu: VideosViduApi
        self.images_vidu: ImagesViduApi
        self.audio_vidu: AudioViduApi
        self.videos_jimeng: VideosJimengApi
        self.images_kling: ImagesKlingApi
        self.images_minimax: ImagesMinimaxApi
        self.videos_kling: VideosKlingApi
        self.videos_pixverse: VideosPixverseApi
        self.images_runway: ImagesRunwayApi
        self.assistants: AssistantsApi
        self.audio: AudioApi
        self.batches: BatchesApi
        self.chat: ChatApi
        self.completion: CompletionApi
        self.container: ContainerApi
        self.conversation: ConversationApi
        self.embeddings: EmbeddingsApi
        self.files: FilesApi
        self.flux3video: Flux3VideoApi
        self.flux_model: FluxModelApi
        self.get_result: GetResultApi
        self.image_to_video: ImageToVideoApi
        self.images: ImagesApi
        self.message: MessageApi
        self.models: ModelsApi
        self.moderations: ModerationsApi
        self.music: MusicApi
        self.music_generation: MusicGenerationApi
        self.query: QueryApi
        self.realtime: RealtimeApi
        self.recharge: RechargeApi
        self.responses: ResponsesApi
        self.song: SongApi
        self.sound_generation: SoundGenerationApi
        self.systemone: SystemoneApi
        self.t2a_v2: T2aV2Api
        self.text_to_speech: TextToSpeechApi
        self.text_to_image: TextToImageApi
        self.text_to_video: TextToVideoApi
        self.threads: ThreadsApi
        self.tool: ToolApi
        self.uploads: UploadsApi
        self.vector_stores: VectorStoresApi
        self.video_generation: VideoGenerationApi
        self.video: VideoApi
        self.voice: VoiceApi
        self.responses_google: ResponsesGoogleApi
        self.files_google: FilesGoogleApi
        self.videos_google: VideosGoogleApi
        self.embeddings_google: EmbeddingsGoogleApi
        self.chat_google: ChatGoogleApi
        self.images_google: ImagesGoogleApi
        self.audio_stability_ai: AudioStabilityAiApi
        self.images_stability_ai: ImagesStabilityAiApi
        self.videos_volcengine: VideosVolcengineApi
        self.images_volcengine: ImagesVolcengineApi
        self.images_xai: ImagesXaiApi
        self.videos_xai: VideosXaiApi

        # Initialize API modules
        self.files_anthropic = FilesAnthropicApi(self._client)
        self.videos_zhipu = VideosZhipuApi(self._client)
        self.images_zhipu = ImagesZhipuApi(self._client)
        self.audio_alibaba = AudioAlibabaApi(self._client)
        self.images_alibaba = ImagesAlibabaApi(self._client)
        self.videos_alibaba = VideosAlibabaApi(self._client)
        self.audio_volcengine = AudioVolcengineApi(self._client)
        self.audio_bytedance = AudioBytedanceApi(self._client)
        self.videos_bytedance = VideosBytedanceApi(self._client)
        self.images_bytedance = ImagesBytedanceApi(self._client)
        self.videos_luma_ai = VideosLumaAiApi(self._client)
        self.videos_vidu = VideosViduApi(self._client)
        self.images_vidu = ImagesViduApi(self._client)
        self.audio_vidu = AudioViduApi(self._client)
        self.videos_jimeng = VideosJimengApi(self._client)
        self.images_kling = ImagesKlingApi(self._client)
        self.images_minimax = ImagesMinimaxApi(self._client)
        self.videos_kling = VideosKlingApi(self._client)
        self.videos_pixverse = VideosPixverseApi(self._client)
        self.images_runway = ImagesRunwayApi(self._client)
        self.assistants = AssistantsApi(self._client)
        self.audio = AudioApi(self._client)
        self.batches = BatchesApi(self._client)
        self.chat = ChatApi(self._client)
        self.completion = CompletionApi(self._client)
        self.container = ContainerApi(self._client)
        self.conversation = ConversationApi(self._client)
        self.embeddings = EmbeddingsApi(self._client)
        self.files = FilesApi(self._client)
        self.flux3video = Flux3VideoApi(self._client)
        self.flux_model = FluxModelApi(self._client)
        self.get_result = GetResultApi(self._client)
        self.image_to_video = ImageToVideoApi(self._client)
        self.images = ImagesApi(self._client)
        self.message = MessageApi(self._client)
        self.models = ModelsApi(self._client)
        self.moderations = ModerationsApi(self._client)
        self.music = MusicApi(self._client)
        self.music_generation = MusicGenerationApi(self._client)
        self.query = QueryApi(self._client)
        self.realtime = RealtimeApi(self._client)
        self.recharge = RechargeApi(self._client)
        self.responses = ResponsesApi(self._client)
        self.song = SongApi(self._client)
        self.sound_generation = SoundGenerationApi(self._client)
        self.systemone = SystemoneApi(self._client)
        self.t2a_v2 = T2aV2Api(self._client)
        self.text_to_speech = TextToSpeechApi(self._client)
        self.text_to_image = TextToImageApi(self._client)
        self.text_to_video = TextToVideoApi(self._client)
        self.threads = ThreadsApi(self._client)
        self.tool = ToolApi(self._client)
        self.uploads = UploadsApi(self._client)
        self.vector_stores = VectorStoresApi(self._client)
        self.video_generation = VideoGenerationApi(self._client)
        self.video = VideoApi(self._client)
        self.voice = VoiceApi(self._client)
        self.responses_google = ResponsesGoogleApi(self._client)
        self.files_google = FilesGoogleApi(self._client)
        self.videos_google = VideosGoogleApi(self._client)
        self.embeddings_google = EmbeddingsGoogleApi(self._client)
        self.chat_google = ChatGoogleApi(self._client)
        self.images_google = ImagesGoogleApi(self._client)
        self.audio_stability_ai = AudioStabilityAiApi(self._client)
        self.images_stability_ai = ImagesStabilityAiApi(self._client)
        self.videos_volcengine = VideosVolcengineApi(self._client)
        self.images_volcengine = ImagesVolcengineApi(self._client)
        self.images_xai = ImagesXaiApi(self._client)
        self.videos_xai = VideosXaiApi(self._client)

    def set_api_key(self, api_key: str) -> 'SdkworkAiClient':
        """Set API key for authentication."""
        self._client.set_api_key(api_key)
        return self

    def set_auth_token(self, token: str) -> 'SdkworkAiClient':
        """Set auth token for authentication."""
        self._client.set_auth_token(token)
        return self

    def set_access_token(self, token: str) -> 'SdkworkAiClient':
        """Set access token for authentication."""
        self._client.set_access_token(token)
        return self

    def set_header(self, key: str, value: str) -> 'SdkworkAiClient':
        """Set custom header."""
        self._client.set_header(key, value)
        return self

    @property
    def http(self) -> HttpClient:
        """Get the underlying HTTP client."""
        return self._client


def create_client(config: SdkConfig) -> SdkworkAiClient:
    """Create a new SDK client instance."""
    return SdkworkAiClient(config)
