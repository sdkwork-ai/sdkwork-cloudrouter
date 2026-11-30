import Foundation

public class McpApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// List admin categories
    public func categoriesList() async throws -> CategoriesListResult? {
        return try await client.get(ApiPaths.backendPath("/mcp/categories"), responseType: CategoriesListResult.self)
    }

    /// Upsert admin category
    public func categoriesCreate() async throws -> CategoriesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/categories"), body: nil, responseType: CategoriesCreateResult.self)
    }

    /// List admin invocations
    public func invocationsList() async throws -> InvocationsListResult? {
        return try await client.get(ApiPaths.backendPath("/mcp/invocations"), responseType: InvocationsListResult.self)
    }

    /// Append admin invocation
    public func invocationsCreate() async throws -> InvocationsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/invocations"), body: nil, responseType: InvocationsCreateResult.self)
    }

    /// List admin servers
    public func serversList() async throws -> ServersListResult? {
        return try await client.get(ApiPaths.backendPath("/mcp/servers"), responseType: ServersListResult.self)
    }

    /// Create admin server
    public func serversCreate() async throws -> ServersCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/servers"), body: nil, responseType: ServersCreateResult.self)
    }

    /// List admin connectors
    public func serversConnectorsList(serverId: String) async throws -> ServersConnectorsListResult? {
        return try await client.get(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverId, PathParameterSpec(name: "serverId", style: "simple", explode: false)))/connectors"), responseType: ServersConnectorsListResult.self)
    }

    /// Upsert admin connector
    public func serversConnectorsCreate(serverId: String) async throws -> ServersConnectorsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverId, PathParameterSpec(name: "serverId", style: "simple", explode: false)))/connectors"), body: nil, responseType: ServersConnectorsCreateResult.self)
    }

    /// Delete admin connector
    public func serversConnectorsDelete(serverId: String, connectorKey: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverId, PathParameterSpec(name: "serverId", style: "simple", explode: false)))/connectors/\(serializePathParameter(connectorKey, PathParameterSpec(name: "connectorKey", style: "simple", explode: false)))"))
    }

    /// Upsert admin prompt
    public func serversPromptsCreate(serverId: String) async throws -> ServersPromptsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverId, PathParameterSpec(name: "serverId", style: "simple", explode: false)))/prompts"), body: nil, responseType: ServersPromptsCreateResult.self)
    }

    /// Upsert admin resource
    public func serversResourcesCreate(serverId: String) async throws -> ServersResourcesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverId, PathParameterSpec(name: "serverId", style: "simple", explode: false)))/resources"), body: nil, responseType: ServersResourcesCreateResult.self)
    }

    /// Upsert admin tool
    public func serversToolsCreate(serverId: String) async throws -> ServersToolsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverId, PathParameterSpec(name: "serverId", style: "simple", explode: false)))/tools"), body: nil, responseType: ServersToolsCreateResult.self)
    }

    /// Delete admin server
    public func serversDelete(serverKey: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverKey, PathParameterSpec(name: "serverKey", style: "simple", explode: false)))"))
    }

    /// Update admin server
    public func serversUpdate(serverKey: String) async throws -> ServersUpdateResult? {
        return try await client.put(ApiPaths.backendPath("/mcp/servers/\(serializePathParameter(serverKey, PathParameterSpec(name: "serverKey", style: "simple", explode: false)))"), body: nil, responseType: ServersUpdateResult.self)
    }

    private struct PathParameterSpec {
        let name: String
        let style: String
        let explode: Bool
    }

    private func serializePathParameter(_ value: Any?, _ spec: PathParameterSpec) -> String {
        guard let value else { return "" }
        let style = spec.style.isEmpty ? "simple" : spec.style
        if let array = value as? [Any] {
            return serializePathArray(spec.name, array, style, spec.explode)
        }
        if let object = value as? [String: Any] {
            return serializePathObject(spec.name, object, style, spec.explode)
        }
        return pathPrimitivePrefix(spec.name, style) + pathEncode(String(describing: value))
    }

    private func serializePathArray(_ name: String, _ values: [Any], _ style: String, _ explode: Bool) -> String {
        let serialized = values.map { pathEncode(String(describing: $0)) }
        if serialized.isEmpty { return pathPrefix(name, style) }
        if style == "matrix" {
            if explode {
                return serialized.map { ";\(name)=\($0)" }.joined()
            }
            return ";\(name)=" + serialized.joined(separator: ",")
        }
        let separator = explode ? "." : ","
        return pathPrefix(name, style) + serialized.joined(separator: separator)
    }

    private func serializePathObject(_ name: String, _ values: [String: Any], _ style: String, _ explode: Bool) -> String {
        var entries: [String] = []
        var exploded: [String] = []
        for (key, value) in values {
            let escapedKey = pathEncode(key)
            let escapedValue = pathEncode(String(describing: value))
            if explode {
                if style == "matrix" {
                    exploded.append(";\(escapedKey)=\(escapedValue)")
                } else {
                    exploded.append("\(escapedKey)=\(escapedValue)")
                }
            } else {
                entries.append(escapedKey)
                entries.append(escapedValue)
            }
        }
        if style == "matrix" {
            if explode {
                return exploded.joined()
            }
            return ";\(name)=" + entries.joined(separator: ",")
        }
        if explode {
            let separator = style == "label" ? "." : ","
            return pathPrefix(name, style) + exploded.joined(separator: separator)
        }
        return pathPrefix(name, style) + entries.joined(separator: ",")
    }

    private func pathPrefix(_ name: String, _ style: String) -> String {
        if style == "label" { return "." }
        if style == "matrix" { return ";\(name)" }
        return ""
    }

    private func pathPrimitivePrefix(_ name: String, _ style: String) -> String {
        style == "matrix" ? ";\(name)=" : pathPrefix(name, style)
    }

    private func pathEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? value
    }


}
