import Foundation

/// API modules for cloudrouter-backend-sdk
public struct API {
    public static let ai = AiApi.self
    public static let billing = BillingApi.self
    public static let datacenter = DatacenterApi.self
    public static let mcp = McpApi.self
    public static let memory = MemoryApi.self
    public static let payments = PaymentsApi.self
    public static let pricing = PricingApi.self
    public static let recharges = RechargesApi.self
    public static let storage = StorageApi.self
    public static let system = SystemApi.self
}
