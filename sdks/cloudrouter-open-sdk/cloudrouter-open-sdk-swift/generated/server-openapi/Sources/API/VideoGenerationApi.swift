import Foundation

public class VideoGenerationApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// MiniMax video generation
    public func createVideoGeneration(body: MinimaxVideoGenerationRequest) async throws -> MinimaxVideoGenerationTask? {
        return try await client.post(ApiPaths.aiPath("/video_generation"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: MinimaxVideoGenerationTask.self)
    }



}
