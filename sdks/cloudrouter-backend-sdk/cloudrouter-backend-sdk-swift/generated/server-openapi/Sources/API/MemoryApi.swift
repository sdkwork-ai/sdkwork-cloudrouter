import Foundation

public class MemoryApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// List memory records
    public func memoriesList() async throws -> MemoriesListResult? {
        return try await client.get(ApiPaths.backendPath("/memory/memories"), responseType: MemoriesListResult.self)
    }

    /// List memory categories
    public func spacesList() async throws -> SpacesListResult? {
        return try await client.get(ApiPaths.backendPath("/memory/spaces"), responseType: SpacesListResult.self)
    }



}
