import Foundation

public class VideoApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// List videos
    public func list(limit: Int? = nil, order: String? = nil, after: String? = nil, before: String? = nil) async throws -> OpenAiVideoList? {
        let query = buildQueryString([
            QueryParameterSpec(name: "limit", value: limit, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "order", value: order, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "after", value: after, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "before", value: before, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.aiPath("/videos"), query), responseType: OpenAiVideoList.self)
    }

    /// Create video
    public func create(body: OpenAiVideoCreateRequest) async throws -> OpenAiVideo? {
        return try await client.post(ApiPaths.aiPath("/videos"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiVideo.self)
    }

    /// Kling create avatar video
    public func createAvatarImage2video(body: KlingAvatarCreateRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post(ApiPaths.aiPath("/videos/avatar/image2video"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }

    /// Create video character
    public func createCharacter(body: OpenAiVideoCharacterCreateRequest) async throws -> OpenAiVideoCharacter? {
        return try await client.post(ApiPaths.aiPath("/videos/characters"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiVideoCharacter.self)
    }

    /// Retrieve video character
    public func listCharacters(characterId: String) async throws -> OpenAiVideoCharacter? {
        return try await client.get(ApiPaths.aiPath("/videos/characters/\(serializePathParameter(characterId, PathParameterSpec(name: "character_id", style: "simple", explode: false)))"), responseType: OpenAiVideoCharacter.self)
    }

    /// Edit video
    public func createEdit(body: OpenAiVideoEditRequest) async throws -> OpenAiVideo? {
        return try await client.post(ApiPaths.aiPath("/videos/edits"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiVideo.self)
    }

    /// Extend video
    public func createExtension(body: OpenAiVideoExtendRequest) async throws -> OpenAiVideo? {
        return try await client.post(ApiPaths.aiPath("/videos/extensions"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiVideo.self)
    }

    /// Kling image to video
    public func createImage2video(body: KlingImageToVideoRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post(ApiPaths.aiPath("/videos/image2video"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling retrieve image-to-video generation
    public func listImage2video(taskId: String) async throws -> KlingVideoGenerationTask? {
        return try await client.get(ApiPaths.aiPath("/videos/image2video/\(serializePathParameter(taskId, PathParameterSpec(name: "task_id", style: "simple", explode: false)))"), responseType: KlingVideoGenerationTask.self)
    }

    /// Kling video generation
    public func createText2video(body: KlingVideoGenerationRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post(ApiPaths.aiPath("/videos/text2video"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }

    /// Kling retrieve video generation
    public func listText2video(taskId: String) async throws -> KlingVideoGenerationTask? {
        return try await client.get(ApiPaths.aiPath("/videos/text2video/\(serializePathParameter(taskId, PathParameterSpec(name: "task_id", style: "simple", explode: false)))"), responseType: KlingVideoGenerationTask.self)
    }

    /// Delete video
    public func delete(videoId: String) async throws -> DeleteResult? {
        return try await client.delete(ApiPaths.aiPath("/videos/\(serializePathParameter(videoId, PathParameterSpec(name: "video_id", style: "simple", explode: false)))"), responseType: DeleteResult.self)
    }

    /// Retrieve video
    public func retrieve(videoId: String) async throws -> OpenAiVideo? {
        return try await client.get(ApiPaths.aiPath("/videos/\(serializePathParameter(videoId, PathParameterSpec(name: "video_id", style: "simple", explode: false)))"), responseType: OpenAiVideo.self)
    }

    /// Retrieve video content
    public func content(videoId: String) async throws -> String? {
        return try await client.get(ApiPaths.aiPath("/videos/\(serializePathParameter(videoId, PathParameterSpec(name: "video_id", style: "simple", explode: false)))/content"), responseType: String.self)
    }

    /// Remix video
    public func createRemix(videoId: String, body: OpenAiVideoRemixRequest) async throws -> OpenAiVideo? {
        return try await client.post(ApiPaths.aiPath("/videos/\(serializePathParameter(videoId, PathParameterSpec(name: "video_id", style: "simple", explode: false)))/remix"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: OpenAiVideo.self)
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

    private struct QueryParameterSpec {
        let name: String
        let value: Any?
        let style: String
        let explode: Bool
        let allowReserved: Bool
        let contentType: String?
    }

    private func buildQueryString(_ parameters: [QueryParameterSpec]) -> String {
        var pairs: [String] = []
        for parameter in parameters {
            appendSerializedParameter(&pairs, parameter)
        }
        return pairs.joined(separator: "&")
    }

    private func appendSerializedParameter(_ pairs: inout [String], _ parameter: QueryParameterSpec) {
        guard let value = parameter.value else { return }
        if let contentType = parameter.contentType, !contentType.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let data = (try? JSONSerialization.data(withJSONObject: value, options: [])) ?? Data(String(describing: value).utf8)
            let json = String(data: data, encoding: .utf8) ?? String(describing: value)
            pairs.append("\(urlEncode(parameter.name))=\(encodeQueryValue(json, allowReserved: parameter.allowReserved))")
            return
        }

        let style = parameter.style.isEmpty ? "form" : parameter.style
        if style == "deepObject", let object = value as? [String: Any] {
            appendDeepObjectParameter(&pairs, name: parameter.name, values: object, allowReserved: parameter.allowReserved)
        } else if let array = value as? [Any] {
            appendArrayParameter(&pairs, name: parameter.name, values: array, style: style, explode: parameter.explode, allowReserved: parameter.allowReserved)
        } else if let object = value as? [String: Any] {
            appendObjectParameter(&pairs, name: parameter.name, values: object, style: style, explode: parameter.explode, allowReserved: parameter.allowReserved)
        } else {
            pairs.append("\(urlEncode(parameter.name))=\(encodeQueryValue(String(describing: value), allowReserved: parameter.allowReserved))")
        }
    }

    private func appendArrayParameter(
        _ pairs: inout [String],
        name: String,
        values: [Any],
        style: String,
        explode: Bool,
        allowReserved: Bool
    ) {
        let serialized = values.map { String(describing: $0) }
        guard !serialized.isEmpty else { return }
        if style == "form" && explode {
            for item in serialized {
                pairs.append("\(urlEncode(name))=\(encodeQueryValue(item, allowReserved: allowReserved))")
            }
            return
        }
        pairs.append("\(urlEncode(name))=\(encodeQueryValue(serialized.joined(separator: ","), allowReserved: allowReserved))")
    }

    private func appendObjectParameter(
        _ pairs: inout [String],
        name: String,
        values: [String: Any],
        style: String,
        explode: Bool,
        allowReserved: Bool
    ) {
        var serialized: [String] = []
        for (key, value) in values {
            if style == "form" && explode {
                pairs.append("\(urlEncode(key))=\(encodeQueryValue(String(describing: value), allowReserved: allowReserved))")
            } else {
                serialized.append(key)
                serialized.append(String(describing: value))
            }
        }
        if !serialized.isEmpty {
            pairs.append("\(urlEncode(name))=\(encodeQueryValue(serialized.joined(separator: ","), allowReserved: allowReserved))")
        }
    }

    private func appendDeepObjectParameter(_ pairs: inout [String], name: String, values: [String: Any], allowReserved: Bool) {
        for (key, value) in values {
            pairs.append("\(urlEncode("\(name)[\(key)]"))=\(encodeQueryValue(String(describing: value), allowReserved: allowReserved))")
        }
    }

    private func encodeQueryValue(_ value: String, allowReserved: Bool) -> String {
        var encoded = urlEncode(value)
        if !allowReserved { return encoded }
        [
            "%3A": ":", "%2F": "/", "%3F": "?", "%23": "#",
            "%5B": "[", "%5D": "]", "%40": "@", "%21": "!",
            "%24": "$", "%26": "&", "%27": "'", "%28": "(",
            "%29": ")", "%2A": "*", "%2B": "+", "%2C": ",",
            "%3B": ";", "%3D": "=",
        ].forEach { encoded = encoded.replacingOccurrences(of: $0.key, with: $0.value) }
        return encoded
    }

    private func urlEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? value
    }

}
