import Foundation

public class ImagesApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Create image edit
    public func createEdit(body: OpenAiImageEditRequest) async throws -> OpenAiImageList? {
        return try await client.post(ApiPaths.aiPath("/images/edits"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiImageList.self)
    }

    /// Create image
    public func createGeneration(body: OpenAiImageGenerationRequest) async throws -> OpenAiImageList? {
        return try await client.post(ApiPaths.aiPath("/images/generations"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiImageList.self)
    }

    /// Kling retrieve image generation task
    public func listGenerations(taskId: String) async throws -> KlingImageGenerationTask? {
        return try await client.get(ApiPaths.aiPath("/images/generations/\(serializePathParameter(taskId, PathParameterSpec(name: "task_id", style: "simple", explode: false)))"), responseType: KlingImageGenerationTask.self)
    }

    /// Create image variation
    public func createVariation(body: OpenAiImageVariationRequest) async throws -> OpenAiImageList? {
        return try await client.post(ApiPaths.aiPath("/images/variations"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiImageList.self)
    }

    /// xAI Grok Imagine retrieve deferred image
    public func retrieve(requestId: String) async throws -> XaiDeferredImageResponse? {
        return try await client.get(ApiPaths.aiPath("/images/\(serializePathParameter(requestId, PathParameterSpec(name: "request_id", style: "simple", explode: false)))"), responseType: XaiDeferredImageResponse.self)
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
