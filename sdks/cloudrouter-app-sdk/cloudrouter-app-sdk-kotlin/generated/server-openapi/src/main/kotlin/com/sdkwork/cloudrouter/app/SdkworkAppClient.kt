package com.sdkwork.cloudrouter.app

import com.sdkwork.common.core.SdkConfig
import com.sdkwork.cloudrouter.app.http.HttpClient
import com.sdkwork.cloudrouter.app.api.AiApi
import com.sdkwork.cloudrouter.app.api.IamApi
import com.sdkwork.cloudrouter.app.api.NotificationApi
import com.sdkwork.cloudrouter.app.api.RuntimeApi
import com.sdkwork.cloudrouter.app.api.SystemApi

open class SdkworkAppClient {
    private val httpClient: HttpClient

    lateinit var ai: AiApi
    lateinit var iam: IamApi
    lateinit var notification: NotificationApi
    lateinit var runtime: RuntimeApi
    lateinit var system: SystemApi

    constructor(baseUrl: String) {
        this.httpClient = HttpClient(baseUrl)
        ai = AiApi(httpClient)
        iam = IamApi(httpClient)
        notification = NotificationApi(httpClient)
        runtime = RuntimeApi(httpClient)
        system = SystemApi(httpClient)
    }

    constructor(config: SdkConfig) {
        this.httpClient = HttpClient(config)
        ai = AiApi(httpClient)
        iam = IamApi(httpClient)
        notification = NotificationApi(httpClient)
        runtime = RuntimeApi(httpClient)
        system = SystemApi(httpClient)
    }
    fun setAuthToken(token: String): SdkworkAppClient {
        httpClient.setAuthToken(token)
        return this
    }

    fun setAccessToken(token: String): SdkworkAppClient {
        httpClient.setAccessToken(token)
        return this
    }

    fun setHeader(key: String, value: String): SdkworkAppClient {
        httpClient.setHeader(key, value)
        return this
    }
}
