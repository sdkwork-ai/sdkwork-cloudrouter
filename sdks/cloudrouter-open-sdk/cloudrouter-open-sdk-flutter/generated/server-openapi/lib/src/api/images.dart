import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class ImagesApi {
  final HttpClient _client;

  ImagesApi(this._client);

  /// Create image edit
  Future<OpenAiImageList?> createEdit(OpenAiImageEditRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/images/edits'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : OpenAiImageList.fromJson(map);
    })();
  }

  /// Create image
  Future<OpenAiImageList?> createGeneration(OpenAiImageGenerationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/images/generations'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : OpenAiImageList.fromJson(map);
    })();
  }

  /// Kling retrieve image generation task
  Future<KlingImageGenerationTask?> listGenerations(String taskId) async {
    final response = await _client.get(ApiPaths.aiPath('/images/generations/${serializePathParameter(taskId, const PathParameterSpec('task_id', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : KlingImageGenerationTask.fromJson(map);
    })();
  }

  /// Create image variation
  Future<OpenAiImageList?> createVariation(OpenAiImageVariationRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/images/variations'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : OpenAiImageList.fromJson(map);
    })();
  }

  /// xAI Grok Imagine retrieve deferred image
  Future<XaiDeferredImageResponse?> retrieve(String requestId) async {
    final response = await _client.get(ApiPaths.aiPath('/images/${serializePathParameter(requestId, const PathParameterSpec('request_id', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : XaiDeferredImageResponse.fromJson(map);
    })();
  }
}

class PathParameterSpec {
  final String name;
  final String style;
  final bool explode;

  const PathParameterSpec(this.name, this.style, this.explode);
}

String serializePathParameter(dynamic value, PathParameterSpec spec) {
  if (value == null) return '';
  final style = spec.style.trim().isEmpty ? 'simple' : spec.style;
  if (value is Iterable) {
    return serializePathArray(spec.name, value, style, spec.explode);
  }
  if (value is Map) {
    return serializePathObject(spec.name, value, style, spec.explode);
  }
  return pathPrimitivePrefix(spec.name, style) + Uri.encodeComponent(value.toString());
}

String serializePathArray(String name, Iterable values, String style, bool explode) {
  final serialized = values.where((item) => item != null).map((item) => Uri.encodeComponent(item.toString())).toList();
  if (serialized.isEmpty) return pathPrefix(name, style);
  if (style == 'matrix') {
    if (explode) {
      return serialized.map((item) => ';$name=$item').join();
    }
    return ';$name=${serialized.join(',')}';
  }
  final separator = explode ? '.' : ',';
  return pathPrefix(name, style) + serialized.join(separator);
}

String serializePathObject(String name, Map values, String style, bool explode) {
  final entries = <String>[];
  final exploded = <String>[];
  values.forEach((key, value) {
    if (value == null) return;
    final escapedKey = Uri.encodeComponent(key.toString());
    final escapedValue = Uri.encodeComponent(value.toString());
    if (explode) {
      if (style == 'matrix') {
        exploded.add(';$escapedKey=$escapedValue');
      } else {
        exploded.add('$escapedKey=$escapedValue');
      }
    } else {
      entries.add(escapedKey);
      entries.add(escapedValue);
    }
  });
  if (style == 'matrix') {
    if (explode) return exploded.join();
    return ';$name=${entries.join(',')}';
  }
  if (explode) {
    final separator = style == 'label' ? '.' : ',';
    return pathPrefix(name, style) + exploded.join(separator);
  }
  return pathPrefix(name, style) + entries.join(',');
}

String pathPrefix(String name, String style) {
  if (style == 'label') return '.';
  if (style == 'matrix') return ';$name';
  return '';
}

String pathPrimitivePrefix(String name, String style) {
  return style == 'matrix' ? ';$name=' : pathPrefix(name, style);
}
