import '../http/client.dart';
import '../models.dart';

import 'response_helpers.dart';


class ImagesXaiApi {
  final HttpClient _client;

  ImagesXaiApi(this._client);

  /// xAI Grok Imagine image edit
  Future<XaiImageGenerationResponse?> createV1ImagesEdit(XaiImageEditRequest body) async {
    final payload = body.toJson();
    final response = await _client.post('/xai/v1/images/edits', body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : XaiImageGenerationResponse.fromJson(map);
    })();
  }

  /// xAI Grok Imagine image generation
  Future<XaiImageGenerationResponse?> createV1ImagesGeneration(XaiImageGenerationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post('/xai/v1/images/generations', body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : XaiImageGenerationResponse.fromJson(map);
    })();
  }
}
