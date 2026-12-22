import Foundation

public class ImagesXaiApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// xAI Grok Imagine image edit
    public func createV1ImagesEdit(body: XaiImageEditRequest) async throws -> XaiImageGenerationResponse? {
        return try await client.post("/xai/v1/images/edits", body: body, params: nil, headers: nil, contentType: "application/json", responseType: XaiImageGenerationResponse.self)
    }

    /// xAI Grok Imagine image generation
    public func createV1ImagesGeneration(body: XaiImageGenerationRequest) async throws -> XaiImageGenerationResponse? {
        return try await client.post("/xai/v1/images/generations", body: body, params: nil, headers: nil, contentType: "application/json", responseType: XaiImageGenerationResponse.self)
    }



}
