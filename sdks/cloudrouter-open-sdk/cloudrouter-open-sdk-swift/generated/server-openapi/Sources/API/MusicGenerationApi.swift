import Foundation

public class MusicGenerationApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Minimax create music generation
    public func createMusicGeneration(body: MiniMaxMusicGenerationRequest) async throws -> MiniMaxMusicGenerationResponse? {
        return try await client.post(ApiPaths.aiPath("/music_generation"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: MiniMaxMusicGenerationResponse.self)
    }



}
