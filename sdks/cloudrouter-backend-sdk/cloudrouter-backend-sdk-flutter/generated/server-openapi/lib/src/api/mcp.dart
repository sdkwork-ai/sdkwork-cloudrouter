import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class McpApi {
  final HttpClient _client;

  McpApi(this._client);

  /// List admin categories
  Future<CategoriesListResult?> categoriesList() async {
    final response = await _client.get(ApiPaths.backendPath('/mcp/categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CategoriesListResult.fromJson(map);
    })();
  }

  /// Upsert admin category
  Future<CategoriesCreateResult?> categoriesCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CategoriesCreateResult.fromJson(map);
    })();
  }

  /// List admin invocations
  Future<InvocationsListResult?> invocationsList() async {
    final response = await _client.get(ApiPaths.backendPath('/mcp/invocations'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : InvocationsListResult.fromJson(map);
    })();
  }

  /// Append admin invocation
  Future<InvocationsCreateResult?> invocationsCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/invocations'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : InvocationsCreateResult.fromJson(map);
    })();
  }

  /// List admin servers
  Future<ServersListResult?> serversList() async {
    final response = await _client.get(ApiPaths.backendPath('/mcp/servers'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersListResult.fromJson(map);
    })();
  }

  /// Create admin server
  Future<ServersCreateResult?> serversCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/servers'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersCreateResult.fromJson(map);
    })();
  }

  /// List admin connectors
  Future<ServersConnectorsListResult?> serversConnectorsList(String serverId) async {
    final response = await _client.get(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverId, const PathParameterSpec('serverId', 'simple', false))}/connectors'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersConnectorsListResult.fromJson(map);
    })();
  }

  /// Upsert admin connector
  Future<ServersConnectorsCreateResult?> serversConnectorsCreate(String serverId) async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverId, const PathParameterSpec('serverId', 'simple', false))}/connectors'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersConnectorsCreateResult.fromJson(map);
    })();
  }

  /// Delete admin connector
  Future<void> serversConnectorsDelete(String serverId, String connectorKey) async {
    await _client.delete(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverId, const PathParameterSpec('serverId', 'simple', false))}/connectors/${serializePathParameter(connectorKey, const PathParameterSpec('connectorKey', 'simple', false))}'));
  }

  /// Upsert admin prompt
  Future<ServersPromptsCreateResult?> serversPromptsCreate(String serverId) async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverId, const PathParameterSpec('serverId', 'simple', false))}/prompts'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersPromptsCreateResult.fromJson(map);
    })();
  }

  /// Upsert admin resource
  Future<ServersResourcesCreateResult?> serversResourcesCreate(String serverId) async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverId, const PathParameterSpec('serverId', 'simple', false))}/resources'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersResourcesCreateResult.fromJson(map);
    })();
  }

  /// Upsert admin tool
  Future<ServersToolsCreateResult?> serversToolsCreate(String serverId) async {
    final response = await _client.post(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverId, const PathParameterSpec('serverId', 'simple', false))}/tools'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersToolsCreateResult.fromJson(map);
    })();
  }

  /// Delete admin server
  Future<void> serversDelete(String serverKey) async {
    await _client.delete(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverKey, const PathParameterSpec('serverKey', 'simple', false))}'));
  }

  /// Update admin server
  Future<ServersUpdateResult?> serversUpdate(String serverKey) async {
    final response = await _client.put(ApiPaths.backendPath('/mcp/servers/${serializePathParameter(serverKey, const PathParameterSpec('serverKey', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServersUpdateResult.fromJson(map);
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
