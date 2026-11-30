package com.sdkwork.cloudrouter.backend

import com.sdkwork.common.core.SdkConfig
import com.sdkwork.cloudrouter.backend.http.HttpClient
import com.sdkwork.cloudrouter.backend.api.AiApi
import com.sdkwork.cloudrouter.backend.api.BillingApi
import com.sdkwork.cloudrouter.backend.api.SystemApi
import com.sdkwork.cloudrouter.backend.api.PaymentsApi
import com.sdkwork.cloudrouter.backend.api.PricingApi
import com.sdkwork.cloudrouter.backend.api.RechargesApi
import com.sdkwork.cloudrouter.backend.api.StorageApi

open class SdkworkBackendClient {
    private val httpClient: HttpClient

    lateinit var ai: AiApi
    lateinit var billing: BillingApi
    lateinit var system: SystemApi
    lateinit var payments: PaymentsApi
    lateinit var pricing: PricingApi
    lateinit var recharges: RechargesApi
    lateinit var storage: StorageApi

    constructor(baseUrl: String) {
        this.httpClient = HttpClient(baseUrl)
        ai = AiApi(httpClient)
        billing = BillingApi(httpClient)
        system = SystemApi(httpClient)
        payments = PaymentsApi(httpClient)
        pricing = PricingApi(httpClient)
        recharges = RechargesApi(httpClient)
        storage = StorageApi(httpClient)
    }

    constructor(config: SdkConfig) {
        this.httpClient = HttpClient(config)
        ai = AiApi(httpClient)
        billing = BillingApi(httpClient)
        system = SystemApi(httpClient)
        payments = PaymentsApi(httpClient)
        pricing = PricingApi(httpClient)
        recharges = RechargesApi(httpClient)
        storage = StorageApi(httpClient)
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
