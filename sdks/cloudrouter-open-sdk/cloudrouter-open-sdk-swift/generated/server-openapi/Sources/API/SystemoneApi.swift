import Foundation

public class SystemoneApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// TypeSafe AI System One decision
    public func create(body: TypeSafeSystemOneRequest) async throws -> TypeSafeSystemOneResponse? {
        return try await client.post(ApiPaths.aiPath("/systemone"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: TypeSafeSystemOneResponse.self)
    }



}
