import Foundation

public class VideosKlingApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Kling create motion control video
    public func createKling(body: KlingMotionControlRequest) async throws -> KlingVideoGenerationTask? {
        return try await client.post("/motion-control/kling-2.6", body: body, params: nil, headers: nil, contentType: "application/json", responseType: KlingVideoGenerationTask.self)
    }



}
