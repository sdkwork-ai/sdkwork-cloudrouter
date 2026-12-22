import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class VideoGenerationApi {
  final HttpClient _client;

  VideoGenerationApi(this._client);

  /// MiniMax video generation
  Future<MinimaxVideoGenerationTask?> createVideoGeneration(MinimaxVideoGenerationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/video_generation'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MinimaxVideoGenerationTask.fromJson(map);
    })();
  }
}
