import '../http/client.dart';
import '../models.dart';

import 'response_helpers.dart';


class VideosKlingApi {
  final HttpClient _client;

  VideosKlingApi(this._client);

  /// Kling create motion control video
  Future<KlingVideoGenerationTask?> createKling(KlingMotionControlRequest body) async {
    final payload = body.toJson();
    final response = await _client.post('/motion-control/kling-2.6', body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : KlingVideoGenerationTask.fromJson(map);
    })();
  }
}
