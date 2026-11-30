namespace Sdkwork.CloudRouter.Backend.Api
{
    /// <summary>
    /// API modules for cloudrouter-backend-sdk
    /// </summary>
    public static class Api
    {
        public static AiApi? Ai { get; set; }
        public static BillingApi? Billing { get; set; }
        public static DatacenterApi? Datacenter { get; set; }
        public static McpApi? Mcp { get; set; }
        public static MemoryApi? Memory { get; set; }
        public static PaymentsApi? Payments { get; set; }
        public static PricingApi? Pricing { get; set; }
        public static RechargesApi? Recharges { get; set; }
        public static StorageApi? Storage { get; set; }
        public static SystemApi? System { get; set; }
    }
}
