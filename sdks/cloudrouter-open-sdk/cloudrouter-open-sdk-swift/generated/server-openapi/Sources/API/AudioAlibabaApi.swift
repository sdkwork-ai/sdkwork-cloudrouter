import Foundation

public class AudioAlibabaApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Alibaba Qwen TTS speech synthesis
    public func createGeneration(body: AlibabaSpeechRequest) async throws -> AlibabaSpeechResponse? {
        return try await client.post("/api/v1/services/aigc/multimodal-generation/generation", body: body, params: nil, headers: nil, contentType: "application/json", responseType: AlibabaSpeechResponse.self)
    }



}
