package com.sdkwork.cloudrouter.backend

import com.sdkwork.common.core.SdkConfig
import com.sdkwork.cloudrouter.backend.http.HttpClient
import com.sdkwork.cloudrouter.backend.api.AiApi
import com.sdkwork.cloudrouter.backend.api.BillingApi
import com.sdkwork.cloudrouter.backend.api.DatacenterApi
import com.sdkwork.cloudrouter.backend.api.McpApi
import com.sdkwork.cloudrouter.backend.api.MemoryApi
import com.sdkwork.cloudrouter.backend.api.PaymentsApi
import com.sdkwork.cloudrouter.backend.api.PricingApi
import com.sdkwork.cloudrouter.backend.api.RechargesApi
import com.sdkwork.cloudrouter.backend.api.StorageApi
import com.sdkwork.cloudrouter.backend.api.SystemApi

open class SdkworkBackendClient {
    private val httpClient: HttpClient

    lateinit var ai: AiApi
    lateinit var billing: BillingApi
    lateinit var datacenter: DatacenterApi
    lateinit var mcp: McpApi
    lateinit var memory: MemoryApi
    lateinit var payments: PaymentsApi
    lateinit var pricing: PricingApi
    lateinit var recharges: RechargesApi
    lateinit var storage: StorageApi
    lateinit var system: SystemApi

    constructor(baseUrl: String) {
        this.httpClient = HttpClient(baseUrl)
        ai = AiApi(httpClient)
        billing = BillingApi(httpClient)
        datacenter = DatacenterApi(httpClient)
        mcp = McpApi(httpClient)
        memory = MemoryApi(httpClient)
        payments = PaymentsApi(httpClient)
        pricing = PricingApi(httpClient)
        recharges = RechargesApi(httpClient)
        storage = StorageApi(httpClient)
        system = SystemApi(httpClient)
    }

    constructor(config: SdkConfig) {
        this.httpClient = HttpClient(config)
        ai = AiApi(httpClient)
        billing = BillingApi(httpClient)
        datacenter = DatacenterApi(httpClient)
        mcp = McpApi(httpClient)
        memory = MemoryApi(httpClient)
        payments = PaymentsApi(httpClient)
        pricing = PricingApi(httpClient)
        recharges = RechargesApi(httpClient)
        storage = StorageApi(httpClient)
        system = SystemApi(httpClient)
    }
    fun setAuthToken(token: String): SdkworkBackendClient {
        httpClient.setAuthToken(token)
        return this
    }

    fun setAccessToken(token: String): SdkworkBackendClient {
        httpClient.setAccessToken(token)
        return this
    }

    fun setHeader(key: String, value: String): SdkworkBackendClient {
        httpClient.setHeader(key, value)
        return this
    }
}
