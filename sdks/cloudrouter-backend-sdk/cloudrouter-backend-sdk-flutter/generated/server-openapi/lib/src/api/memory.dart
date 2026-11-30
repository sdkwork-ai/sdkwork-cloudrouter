import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class MemoryApi {
  final HttpClient _client;

  MemoryApi(this._client);

  /// List memory records
  Future<MemoriesListResult?> memoriesList() async {
    final response = await _client.get(ApiPaths.backendPath('/memory/memories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MemoriesListResult.fromJson(map);
    })();
  }

  /// List memory categories
  Future<SpacesListResult?> spacesList() async {
    final response = await _client.get(ApiPaths.backendPath('/memory/spaces'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SpacesListResult.fromJson(map);
    })();
  }
}
