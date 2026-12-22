import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class T2aV2Api {
  final HttpClient _client;

  T2aV2Api(this._client);

  /// MiniMax speech synthesis
  Future<MinimaxTextToSpeechResponse?> createT2aV(MinimaxTextToSpeechRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/t2a_v2'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MinimaxTextToSpeechResponse.fromJson(map);
    })();
  }
}
