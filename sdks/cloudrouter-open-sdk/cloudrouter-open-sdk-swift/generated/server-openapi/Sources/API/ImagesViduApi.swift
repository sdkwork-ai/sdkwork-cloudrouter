import Foundation

public class ImagesViduApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// Vidu reference to image
    public func createReference2image(body: ViduReferenceToImageRequest) async throws -> ViduImageGenerationTask? {
        return try await client.post("/ent/v2/reference2image", body: body, params: nil, headers: nil, contentType: "application/json", responseType: ViduImageGenerationTask.self)
    }



}
