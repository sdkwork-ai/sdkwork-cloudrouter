import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class MusicGenerationApi {
  final HttpClient _client;

  MusicGenerationApi(this._client);

  /// Minimax create music generation
  Future<MiniMaxMusicGenerationResponse?> createMusicGeneration(MiniMaxMusicGenerationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/music_generation'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MiniMaxMusicGenerationResponse.fromJson(map);
    })();
  }
}
