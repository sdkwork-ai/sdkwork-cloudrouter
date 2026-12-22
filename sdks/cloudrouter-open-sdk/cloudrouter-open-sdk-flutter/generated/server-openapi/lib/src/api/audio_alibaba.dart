import '../http/client.dart';
import '../models.dart';

import 'response_helpers.dart';


class AudioAlibabaApi {
  final HttpClient _client;

  AudioAlibabaApi(this._client);

  /// Alibaba Qwen TTS speech synthesis
  Future<AlibabaSpeechResponse?> createGeneration(AlibabaSpeechRequest body) async {
    final payload = body.toJson();
    final response = await _client.post('/api/v1/services/aigc/multimodal-generation/generation', body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AlibabaSpeechResponse.fromJson(map);
    })();
  }
}
