import Foundation
import SDKworkCommon

public class SdkworkBackendClient {
    private let httpClient: HttpClient
    public let ai: AiApi
    public let billing: BillingApi
    public let datacenter: DatacenterApi
    public let mcp: McpApi
    public let memory: MemoryApi
    public let payments: PaymentsApi
    public let pricing: PricingApi
    public let recharges: RechargesApi
    public let storage: StorageApi
    public let system: SystemApi

    public init(baseURL: String) {
        self.httpClient = HttpClient(baseURL: baseURL)
        self.ai = AiApi(client: httpClient)
        self.billing = BillingApi(client: httpClient)
        self.datacenter = DatacenterApi(client: httpClient)
        self.mcp = McpApi(client: httpClient)
        self.memory = MemoryApi(client: httpClient)
        self.payments = PaymentsApi(client: httpClient)
        self.pricing = PricingApi(client: httpClient)
        self.recharges = RechargesApi(client: httpClient)
        self.storage = StorageApi(client: httpClient)
        self.system = SystemApi(client: httpClient)
    }

    public init(config: SdkConfig) {
        self.httpClient = HttpClient(config: config)
        self.ai = AiApi(client: httpClient)
        self.billing = BillingApi(client: httpClient)
        self.datacenter = DatacenterApi(client: httpClient)
        self.mcp = McpApi(client: httpClient)
        self.memory = MemoryApi(client: httpClient)
        self.payments = PaymentsApi(client: httpClient)
        self.pricing = PricingApi(client: httpClient)
        self.recharges = RechargesApi(client: httpClient)
        self.storage = StorageApi(client: httpClient)
        self.system = SystemApi(client: httpClient)
    }
    public func setAuthToken(_ token: String) -> SdkworkBackendClient {
        httpClient.setAuthToken(token)
        return self
    }

    public func setAccessToken(_ token: String) -> SdkworkBackendClient {
        httpClient.setAccessToken(token)
        return self
    }

    public func setHeader(_ key: String, value: String) -> SdkworkBackendClient {
        httpClient.setHeader(key, value: value)
        return self
    }
}
