import Foundation

public class VideosKlingApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Kling create avatar video
    public func createV1VideosAvatar(body: KlingAvatarCreateRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post("/kling/v1/videos/avatar", body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling video generation
    public func createV1VideosGeneration(body: KlingVideoGenerationRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post("/kling/v1/videos/generations", body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling retrieve video generation
    public func listV1VideosGenerations(taskId: String) async throws -> KlingVideoGenerationTask? {
        return try await client.get("/kling/v1/videos/generations/\(serializePathParameter(taskId, PathParameterSpec(name: "task_id", style: "simple", explode: false)))", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling image to video
    public func createV1VideosImage2video(body: KlingImageToVideoRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post("/kling/v1/videos/image2video", body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling retrieve image-to-video generation
    public func listV1VideosImage2video(taskId: String) async throws -> KlingVideoGenerationTask? {
        return try await client.get("/kling/v1/videos/image2video/\(serializePathParameter(taskId, PathParameterSpec(name: "task_id", style: "simple", explode: false)))", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling create motion control video
    public func createV1VideosMotionControl(body: KlingMotionControlRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post("/kling/v1/videos/motion-control", body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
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
