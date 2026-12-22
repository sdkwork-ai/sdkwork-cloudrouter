import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class Flux3VideoApi {
  final HttpClient _client;

  Flux3VideoApi(this._client);

  /// Black Forest Labs FLUX 3 video generation
  Future<BlackForestLabsVideoGenerationTask?> createFlux3Video(BlackForestLabsVideoGenerationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/flux-3-video'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : BlackForestLabsVideoGenerationTask.fromJson(map);
    })();
  }
}
