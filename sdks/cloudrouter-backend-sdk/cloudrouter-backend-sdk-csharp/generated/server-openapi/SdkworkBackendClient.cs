using System;
using SDKwork.Common.Core;
using SdkHttpClient = Sdkwork.CloudRouter.Backend.Http.HttpClient;
using Sdkwork.CloudRouter.Backend.Api;

namespace Sdkwork.CloudRouter.Backend
{
    public class SdkworkBackendClient
    {
        private readonly SdkHttpClient _httpClient;

        public AiApi Ai { get; }
        public BillingApi Billing { get; }
        public DatacenterApi Datacenter { get; }
        public McpApi Mcp { get; }
        public MemoryApi Memory { get; }
        public PaymentsApi Payments { get; }
        public PricingApi Pricing { get; }
        public RechargesApi Recharges { get; }
        public StorageApi Storage { get; }
        public SystemApi System { get; }

        public SdkworkBackendClient(string baseUrl)
        {
            _httpClient = new SdkHttpClient(baseUrl);
            Ai = new AiApi(_httpClient);
            Billing = new BillingApi(_httpClient);
            Datacenter = new DatacenterApi(_httpClient);
            Mcp = new McpApi(_httpClient);
            Memory = new MemoryApi(_httpClient);
            Payments = new PaymentsApi(_httpClient);
            Pricing = new PricingApi(_httpClient);
            Recharges = new RechargesApi(_httpClient);
            Storage = new StorageApi(_httpClient);
            System = new SystemApi(_httpClient);
        }

        public SdkworkBackendClient(SdkConfig config)
        {
            _httpClient = new SdkHttpClient(config);
            Ai = new AiApi(_httpClient);
            Billing = new BillingApi(_httpClient);
            Datacenter = new DatacenterApi(_httpClient);
            Mcp = new McpApi(_httpClient);
            Memory = new MemoryApi(_httpClient);
            Payments = new PaymentsApi(_httpClient);
            Pricing = new PricingApi(_httpClient);
            Recharges = new RechargesApi(_httpClient);
            Storage = new StorageApi(_httpClient);
            System = new SystemApi(_httpClient);
        }
        public SdkworkBackendClient SetAuthToken(string token)
        {
            _httpClient.SetAuthToken(token);
            return this;
        }

        public SdkworkBackendClient SetAccessToken(string token)
        {
            _httpClient.SetAccessToken(token);
            return this;
        }

        public SdkworkBackendClient SetHeader(string key, string value)
        {
            _httpClient.SetHeader(key, value);
            return this;
        }
    }
}
