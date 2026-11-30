package com.sdkwork.cloudrouter.backend.api

import com.sdkwork.cloudrouter.backend.http.HttpClient

/**
 * API modules for cloudrouter-backend-sdk
 */
class Api(private val client: HttpClient) {
    val ai: AiApi = AiApi(client)
    val billing: BillingApi = BillingApi(client)
    val datacenter: DatacenterApi = DatacenterApi(client)
    val mcp: McpApi = McpApi(client)
    val memory: MemoryApi = MemoryApi(client)
    val payments: PaymentsApi = PaymentsApi(client)
    val pricing: PricingApi = PricingApi(client)
    val recharges: RechargesApi = RechargesApi(client)
    val storage: StorageApi = StorageApi(client)
    val system: SystemApi = SystemApi(client)
}
