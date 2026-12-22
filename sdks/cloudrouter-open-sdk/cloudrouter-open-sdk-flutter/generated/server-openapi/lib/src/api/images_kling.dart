import '../http/client.dart';
import '../models.dart';

import 'response_helpers.dart';


class ImagesKlingApi {
  final HttpClient _client;

  ImagesKlingApi(this._client);

  /// Kling image generation
  Future<KlingImageGenerationTask?> createV1ImagesGeneration(KlingImageGenerationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post('/kling/v1/images/generations', body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : KlingImageGenerationTask.fromJson(map);
    })();
  }
}
