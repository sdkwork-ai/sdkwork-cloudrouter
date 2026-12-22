import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class SystemoneApi {
  final HttpClient _client;

  SystemoneApi(this._client);

  /// TypeSafe AI System One decision
  Future<TypeSafeSystemOneResponse?> create(TypeSafeSystemOneRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.aiPath('/systemone'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : TypeSafeSystemOneResponse.fromJson(map);
    })();
  }
}
