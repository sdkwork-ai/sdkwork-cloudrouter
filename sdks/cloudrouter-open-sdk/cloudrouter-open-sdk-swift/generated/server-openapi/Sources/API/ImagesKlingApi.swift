import Foundation

public class ImagesKlingApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Kling image generation
    public func createV1ImagesGeneration(body: KlingImageGenerationRequest) async throws -> KlingImageGenerationTask? {
        return try await client.post("/kling/v1/images/generations", body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingImageGenerationTask.self)
    }



}
