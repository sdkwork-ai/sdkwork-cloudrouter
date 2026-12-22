import Foundation

public class ImagesZhipuApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Zhipu CogView image generation
    public func createGeneration(body: ZhipuImageGenerationRequest) async throws -> ZhipuImageGenerationResponse? {
        return try await client.post("/api/paas/v4/images/generations", body: body, params: nil, headers: nil, contentType: "application/json", responseType: ZhipuImageGenerationResponse.self)
    }



}
