import Foundation

public class VoiceApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Create an instant voice clone
    public func createAdd(body: ElevenLabsVoiceAddRequest) async throws -> ElevenLabsVoiceAddResponse? {
        return try await client.post(ApiPaths.aiPath("/voices/add"), body: body, params: nil, headers: nil, contentType: "multipart/form-data", responseType: ElevenLabsVoiceAddResponse.self)
    }



}
