package backend

import (
    "github.com/sdkwork/cloudrouter-backend-sdk/api"
    sdkhttp "github.com/sdkwork/cloudrouter-backend-sdk/http"
)

type SdkworkBackendClient struct {
    http *sdkhttp.Client
    Ai *api.AiApi
    Billing *api.BillingApi
    Datacenter *api.DatacenterApi
    Mcp *api.McpApi
    Memory *api.MemoryApi
    Payments *api.PaymentsApi
    Pricing *api.PricingApi
    Recharges *api.RechargesApi
    Storage *api.StorageApi
    System *api.SystemApi
}

func NewSdkworkBackendClient(baseURL string) *SdkworkBackendClient {
    cfg := sdkhttp.NewDefaultConfig(baseURL)
    return NewSdkworkBackendClientWithConfig(cfg)
}

func NewSdkworkBackendClientWithConfig(config sdkhttp.Config) *SdkworkBackendClient {
    client := sdkhttp.NewClient(config)
    return &SdkworkBackendClient{
        http: client,
        Ai: api.NewAiApi(client),
        Billing: api.NewBillingApi(client),
        Datacenter: api.NewDatacenterApi(client),
        Mcp: api.NewMcpApi(client),
        Memory: api.NewMemoryApi(client),
        Payments: api.NewPaymentsApi(client),
        Pricing: api.NewPricingApi(client),
        Recharges: api.NewRechargesApi(client),
        Storage: api.NewStorageApi(client),
        System: api.NewSystemApi(client),
    }
}

func (c *SdkworkBackendClient) SetAuthToken(token string) *SdkworkBackendClient {
    c.http.SetAuthToken(token)
    return c
}

func (c *SdkworkBackendClient) SetAccessToken(token string) *SdkworkBackendClient {
    c.http.SetAccessToken(token)
    return c
}

func (c *SdkworkBackendClient) SetHeader(key string, value string) *SdkworkBackendClient {
    c.http.SetHeader(key, value)
    return c
}

func (c *SdkworkBackendClient) Http() *sdkhttp.Client {
    return c.http
}
