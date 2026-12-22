import '../http/client.dart';
import '../models.dart';



class AudioVolcengineApi {
  final HttpClient _client;

  AudioVolcengineApi(this._client);

  /// Volcengine create speech
  Future<String?> createSpeech(OpenAiSpeechCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post('/api/v3/audio/speech', body: payload, contentType: 'application/json');
    return response;
  }
}
