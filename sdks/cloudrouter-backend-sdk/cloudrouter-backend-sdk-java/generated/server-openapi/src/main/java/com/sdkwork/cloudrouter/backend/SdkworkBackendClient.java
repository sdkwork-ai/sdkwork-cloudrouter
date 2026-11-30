package com.sdkwork.cloudrouter.backend;

import com.sdkwork.common.core.Types;
import com.sdkwork.cloudrouter.backend.http.HttpClient;
import com.sdkwork.cloudrouter.backend.api.AiApi;
import com.sdkwork.cloudrouter.backend.api.BillingApi;
import com.sdkwork.cloudrouter.backend.api.DatacenterApi;
import com.sdkwork.cloudrouter.backend.api.McpApi;
import com.sdkwork.cloudrouter.backend.api.MemoryApi;
import com.sdkwork.cloudrouter.backend.api.PaymentsApi;
import com.sdkwork.cloudrouter.backend.api.PricingApi;
import com.sdkwork.cloudrouter.backend.api.RechargesApi;
import com.sdkwork.cloudrouter.backend.api.StorageApi;
import com.sdkwork.cloudrouter.backend.api.SystemApi;

public class SdkworkBackendClient {
    private final HttpClient httpClient;
    private AiApi ai;
    private BillingApi billing;
    private DatacenterApi datacenter;
    private McpApi mcp;
    private MemoryApi memory;
    private PaymentsApi payments;
    private PricingApi pricing;
    private RechargesApi recharges;
    private StorageApi storage;
    private SystemApi system;

    public SdkworkBackendClient(String baseUrl) {
        this.httpClient = new HttpClient(baseUrl);
        this.ai = new AiApi(httpClient);
        this.billing = new BillingApi(httpClient);
        this.datacenter = new DatacenterApi(httpClient);
        this.mcp = new McpApi(httpClient);
        this.memory = new MemoryApi(httpClient);
        this.payments = new PaymentsApi(httpClient);
        this.pricing = new PricingApi(httpClient);
        this.recharges = new RechargesApi(httpClient);
        this.storage = new StorageApi(httpClient);
        this.system = new SystemApi(httpClient);
    }

    public SdkworkBackendClient(Types.SdkConfig config) {
        this.httpClient = new HttpClient(config);
        this.ai = new AiApi(httpClient);
        this.billing = new BillingApi(httpClient);
        this.datacenter = new DatacenterApi(httpClient);
        this.mcp = new McpApi(httpClient);
        this.memory = new MemoryApi(httpClient);
        this.payments = new PaymentsApi(httpClient);
        this.pricing = new PricingApi(httpClient);
        this.recharges = new RechargesApi(httpClient);
        this.storage = new StorageApi(httpClient);
        this.system = new SystemApi(httpClient);
    }

    public AiApi getAi() {
        return this.ai;
    }

    public BillingApi getBilling() {
        return this.billing;
    }

    public DatacenterApi getDatacenter() {
        return this.datacenter;
    }

    public McpApi getMcp() {
        return this.mcp;
    }

    public MemoryApi getMemory() {
        return this.memory;
    }

    public PaymentsApi getPayments() {
        return this.payments;
    }

    public PricingApi getPricing() {
        return this.pricing;
    }

    public RechargesApi getRecharges() {
        return this.recharges;
    }

    public StorageApi getStorage() {
        return this.storage;
    }

    public SystemApi getSystem() {
        return this.system;
    }
    public SdkworkBackendClient setAuthToken(String token) {
        httpClient.setAuthToken(token);
        return this;
    }

    public SdkworkBackendClient setAccessToken(String token) {
        httpClient.setAccessToken(token);
        return this;
    }

    public SdkworkBackendClient setHeader(String key, String value) {
        httpClient.setHeader(key, value);
        return this;
    }

    public HttpClient getHttpClient() {
        return httpClient;
    }
}
