import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class VoiceApi {
  final HttpClient _client;

  VoiceApi(this._client);

  /// Create an instant voice clone
  Future<ElevenLabsVoiceAddResponse?> createAdd(ElevenLabsVoiceAddRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/voices/add'), body: payload, contentType: 'multipart/form-data');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ElevenLabsVoiceAddResponse.fromJson(map);
    })();
  }
}
