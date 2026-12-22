import Foundation

public class T2aV2Api {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// MiniMax speech synthesis
    public func createT2aV(body: MinimaxTextToSpeechRequest) async throws -> MinimaxTextToSpeechResponse? {
        return try await client.post(ApiPaths.aiPath("/t2a_v2"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: MinimaxTextToSpeechResponse.self)
    }



}
