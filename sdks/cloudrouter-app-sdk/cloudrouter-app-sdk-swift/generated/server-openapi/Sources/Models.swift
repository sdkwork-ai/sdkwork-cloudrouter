import Foundation

public struct AcknowledgeNotificationResponse: Codable {
    public let state: String?
    public let updated: Bool?


    public init(state: String? = nil, updated: Bool? = nil) {
        self.state = state
        self.updated = updated
    }
}

public struct ApiKeysCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ApiKeysListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ApiKeysRevealResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ApiKeysUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct AppApiKeyItem: Codable {
    public let accountGroup: String?
    public let accountGroupName: String?
    public let accountGroups: [String]?
    public let created: String?
    public let defaultForRuntime: Bool?
    public let expires: String?
    public let groupBindings: [[String: Any]]?
    public let id: String?
    public let ipLimit: String?
    public let maskedKey: String?
    public let modalities: [String]?
    public let name: String?
    public let quota: String?
    public let rate: String?
    public let rawKey: String?
    public let status: String?
    public let usedQuota: String?


    public init(accountGroup: String? = nil, accountGroupName: String? = nil, accountGroups: [String]? = nil, created: String? = nil, defaultForRuntime: Bool? = nil, expires: String? = nil, groupBindings: [[String: Any]]? = nil, id: String? = nil, ipLimit: String? = nil, maskedKey: String? = nil, modalities: [String]? = nil, name: String? = nil, quota: String? = nil, rate: String? = nil, rawKey: String? = nil, status: String? = nil, usedQuota: String? = nil) {
        self.accountGroup = accountGroup
        self.accountGroupName = accountGroupName
        self.accountGroups = accountGroups
        self.created = created
        self.defaultForRuntime = defaultForRuntime
        self.expires = expires
        self.groupBindings = groupBindings
        self.id = id
        self.ipLimit = ipLimit
        self.maskedKey = maskedKey
        self.modalities = modalities
        self.name = name
        self.quota = quota
        self.rate = rate
        self.rawKey = rawKey
        self.status = status
        self.usedQuota = usedQuota
    }
}

public struct AppApiKeyListResponse: Codable {
    public let items: [AppApiKeyItem]?
    public let pageInfo: PageInfo?


    public init(items: [AppApiKeyItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AppApiKeyRevealResponse: Codable {
    public let item: AppApiKeyItem?
    public let rawKey: String?


    public init(item: AppApiKeyItem? = nil, rawKey: String? = nil) {
        self.item = item
        self.rawKey = rawKey
    }
}

public struct AppAuthRuntimeSettingsResponse: Codable {
    public let accountScopePolicy: [String: Any]?
    public let inviteCodePolicy: [String: Any]?
    public let leftRailMode: String?
    public let loginMethods: [String]?
    public let oauthLoginEnabled: Bool?
    public let oauthProviders: [String]?
    public let oauthRegion: String?
    public let qrLoginEnabled: Bool?
    public let qrLoginType: String?
    public let recoveryMethods: [String]?
    public let registerMethods: [String]?
    public let verificationPolicy: [String: Any]?


    public init(accountScopePolicy: [String: Any]? = nil, inviteCodePolicy: [String: Any]? = nil, leftRailMode: String? = nil, loginMethods: [String]? = nil, oauthLoginEnabled: Bool? = nil, oauthProviders: [String]? = nil, oauthRegion: String? = nil, qrLoginEnabled: Bool? = nil, qrLoginType: String? = nil, recoveryMethods: [String]? = nil, registerMethods: [String]? = nil, verificationPolicy: [String: Any]? = nil) {
        self.accountScopePolicy = accountScopePolicy
        self.inviteCodePolicy = inviteCodePolicy
        self.leftRailMode = leftRailMode
        self.loginMethods = loginMethods
        self.oauthLoginEnabled = oauthLoginEnabled
        self.oauthProviders = oauthProviders
        self.oauthRegion = oauthRegion
        self.qrLoginEnabled = qrLoginEnabled
        self.qrLoginType = qrLoginType
        self.recoveryMethods = recoveryMethods
        self.registerMethods = registerMethods
        self.verificationPolicy = verificationPolicy
    }
}

public struct AppRoutingAccountGroup: Codable {
    public let authorized: Bool?
    public let availableAccountCount: String?
    public let description: String?
    public let fallbackMode: String?
    public let groupCode: String?
    public let groupName: String?
    public let id: String?
    public let memberAccountCount: String?
    public let modalities: [String]?
    public let resourceCodes: [String]?
    public let resourceGroupCodes: [String]?
    public let routingStrategy: String?
    public let saleMultiplier: String?
    public let status: String?
    public let supportedModels: [AppRoutingSupportedModelEntry]?
    public let supportedVendors: [String]?
    public let tags: [String]?
    public let vendorCode: String?


    public init(authorized: Bool? = nil, availableAccountCount: String? = nil, description: String? = nil, fallbackMode: String? = nil, groupCode: String? = nil, groupName: String? = nil, id: String? = nil, memberAccountCount: String? = nil, modalities: [String]? = nil, resourceCodes: [String]? = nil, resourceGroupCodes: [String]? = nil, routingStrategy: String? = nil, saleMultiplier: String? = nil, status: String? = nil, supportedModels: [AppRoutingSupportedModelEntry]? = nil, supportedVendors: [String]? = nil, tags: [String]? = nil, vendorCode: String? = nil) {
        self.authorized = authorized
        self.availableAccountCount = availableAccountCount
        self.description = description
        self.fallbackMode = fallbackMode
        self.groupCode = groupCode
        self.groupName = groupName
        self.id = id
        self.memberAccountCount = memberAccountCount
        self.modalities = modalities
        self.resourceCodes = resourceCodes
        self.resourceGroupCodes = resourceGroupCodes
        self.routingStrategy = routingStrategy
        self.saleMultiplier = saleMultiplier
        self.status = status
        self.supportedModels = supportedModels
        self.supportedVendors = supportedVendors
        self.tags = tags
        self.vendorCode = vendorCode
    }
}

public struct AppRoutingAccountGroupListResponse: Codable {
    public let items: [AppRoutingAccountGroup]?
    public let pageInfo: PageInfo?


    public init(items: [AppRoutingAccountGroup]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AppRoutingApiKey: Codable {
    public let accountGroups: [AppRoutingApiKeyAccountGroup]?
    public let createdAt: String?
    public let displayKey: String?
    public let id: String?
    public let name: String?
    public let status: String?
    public let totalUsage: String?


    public init(accountGroups: [AppRoutingApiKeyAccountGroup]? = nil, createdAt: String? = nil, displayKey: String? = nil, id: String? = nil, name: String? = nil, status: String? = nil, totalUsage: String? = nil) {
        self.accountGroups = accountGroups
        self.createdAt = createdAt
        self.displayKey = displayKey
        self.id = id
        self.name = name
        self.status = status
        self.totalUsage = totalUsage
    }
}

public struct AppRoutingApiKeyAccountGroup: Codable {
    public let code: String?
    public let id: String?
    public let name: String?


    public init(code: String? = nil, id: String? = nil, name: String? = nil) {
        self.code = code
        self.id = id
        self.name = name
    }
}

public struct AppRoutingApiKeyListResponse: Codable {
    public let items: [AppRoutingApiKey]?
    public let pageInfo: PageInfo?


    public init(items: [AppRoutingApiKey]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AppRoutingModelGroupCatalog: Codable {
    public let modalities: [AppRoutingModelGroupCatalogModality]?


    public init(modalities: [AppRoutingModelGroupCatalogModality]? = nil) {
        self.modalities = modalities
    }
}

public struct AppRoutingModelGroupCatalogItemResponse: Codable {
    public let item: AppRoutingModelGroupCatalog?


    public init(item: AppRoutingModelGroupCatalog? = nil) {
        self.item = item
    }
}

public struct AppRoutingModelGroupCatalogModality: Codable {
    public let modality: String?
    public let vendors: [AppRoutingModelGroupCatalogVendor]?


    public init(modality: String? = nil, vendors: [AppRoutingModelGroupCatalogVendor]? = nil) {
        self.modality = modality
        self.vendors = vendors
    }
}

public struct AppRoutingModelGroupCatalogModel: Codable {
    public let catalogKey: String?
    public let defaultGroupCodes: [String]?
    public let defaultSource: String?
    public let displayName: String?
    public let groups: [AppRoutingModelGroupOption]?
    public let modalities: [String]?
    public let model: String?
    public let vendorCode: String?


    public init(catalogKey: String? = nil, defaultGroupCodes: [String]? = nil, defaultSource: String? = nil, displayName: String? = nil, groups: [AppRoutingModelGroupOption]? = nil, modalities: [String]? = nil, model: String? = nil, vendorCode: String? = nil) {
        self.catalogKey = catalogKey
        self.defaultGroupCodes = defaultGroupCodes
        self.defaultSource = defaultSource
        self.displayName = displayName
        self.groups = groups
        self.modalities = modalities
        self.model = model
        self.vendorCode = vendorCode
    }
}

public struct AppRoutingModelGroupCatalogVendor: Codable {
    public let models: [AppRoutingModelGroupCatalogModel]?
    public let vendorCode: String?
    public let vendorName: String?


    public init(models: [AppRoutingModelGroupCatalogModel]? = nil, vendorCode: String? = nil, vendorName: String? = nil) {
        self.models = models
        self.vendorCode = vendorCode
        self.vendorName = vendorName
    }
}

public struct AppRoutingModelGroupDefault: Codable {
    public let accountGroupCode: String?
    public let accountGroupId: String?
    public let accountGroupName: String?
    public let modality: String?
    public let model: String?
    public let priority: Int?
    public let scope: String?
    public let vendorCode: String?


    public init(accountGroupCode: String? = nil, accountGroupId: String? = nil, accountGroupName: String? = nil, modality: String? = nil, model: String? = nil, priority: Int? = nil, scope: String? = nil, vendorCode: String? = nil) {
        self.accountGroupCode = accountGroupCode
        self.accountGroupId = accountGroupId
        self.accountGroupName = accountGroupName
        self.modality = modality
        self.model = model
        self.priority = priority
        self.scope = scope
        self.vendorCode = vendorCode
    }
}

public struct AppRoutingModelGroupDefaultRequest: Codable {
    public let accountGroup: String?
    public let accountGroups: [String]?
    public let modality: String?
    public let model: String?
    public let scope: String?
    public let vendorCode: String?


    public init(accountGroup: String? = nil, accountGroups: [String]? = nil, modality: String? = nil, model: String? = nil, scope: String? = nil, vendorCode: String? = nil) {
        self.accountGroup = accountGroup
        self.accountGroups = accountGroups
        self.modality = modality
        self.model = model
        self.scope = scope
        self.vendorCode = vendorCode
    }
}

public struct AppRoutingModelGroupDefaultSetResponse: Codable {
    public let accepted: Bool?


    public init(accepted: Bool? = nil) {
        self.accepted = accepted
    }
}

public struct AppRoutingModelGroupDefaults: Codable {
    public let defaults: [AppRoutingModelGroupDefault]?


    public init(defaults: [AppRoutingModelGroupDefault]? = nil) {
        self.defaults = defaults
    }
}

public struct AppRoutingModelGroupDefaultsItemResponse: Codable {
    public let item: AppRoutingModelGroupDefaults?


    public init(item: AppRoutingModelGroupDefaults? = nil) {
        self.item = item
    }
}

public struct AppRoutingModelGroupOption: Codable {
    public let groupCode: String?
    public let groupId: String?
    public let groupName: String?
    public let isDefault: Bool?
    public let selected: Bool?


    public init(groupCode: String? = nil, groupId: String? = nil, groupName: String? = nil, isDefault: Bool? = nil, selected: Bool? = nil) {
        self.groupCode = groupCode
        self.groupId = groupId
        self.groupName = groupName
        self.isDefault = isDefault
        self.selected = selected
    }
}

public struct AppRoutingModelGroups: Codable {
    public let groups: [AppRoutingModelGroupOption]?
    public let model: String?


    public init(groups: [AppRoutingModelGroupOption]? = nil, model: String? = nil) {
        self.groups = groups
        self.model = model
    }
}

public struct AppRoutingModelGroupsItemResponse: Codable {
    public let item: AppRoutingModelGroups?


    public init(item: AppRoutingModelGroups? = nil) {
        self.item = item
    }
}

public struct AppRoutingModelStats: Codable {
    public let lat: String?
    public let m: String?
    public let req: String?
    public let sr: String?
    public let tok: String?


    public init(lat: String? = nil, m: String? = nil, req: String? = nil, sr: String? = nil, tok: String? = nil) {
        self.lat = lat
        self.m = m
        self.req = req
        self.sr = sr
        self.tok = tok
    }
}

public struct AppRoutingRequestTrace: Codable {
    public let duration: String?
    public let endedAt: String?
    public let errorMessageMasked: String?
    public let errorType: String?
    public let httpMethod: String?
    public let id: String?
    public let model: String?
    public let providerErrorCode: String?
    public let requestBytes: String?
    public let requestPath: String?
    public let requestPayloadHash: String?
    public let responseBytes: String?
    public let responsePayloadHash: String?
    public let startedAt: String?
    public let status: String?
    public let streaming: Bool?
    public let time: String?
    public let tokens: String?
    public let traceId: String?
    public let upstreamAccountCode: String?
    public let upstreamAccountGroupCode: String?
    public let upstreamAccountGroupId: String?
    public let upstreamAccountGroupName: String?
    public let upstreamAccountId: String?
    public let upstreamAccountName: String?


    public init(duration: String? = nil, endedAt: String? = nil, errorMessageMasked: String? = nil, errorType: String? = nil, httpMethod: String? = nil, id: String? = nil, model: String? = nil, providerErrorCode: String? = nil, requestBytes: String? = nil, requestPath: String? = nil, requestPayloadHash: String? = nil, responseBytes: String? = nil, responsePayloadHash: String? = nil, startedAt: String? = nil, status: String? = nil, streaming: Bool? = nil, time: String? = nil, tokens: String? = nil, traceId: String? = nil, upstreamAccountCode: String? = nil, upstreamAccountGroupCode: String? = nil, upstreamAccountGroupId: String? = nil, upstreamAccountGroupName: String? = nil, upstreamAccountId: String? = nil, upstreamAccountName: String? = nil) {
        self.duration = duration
        self.endedAt = endedAt
        self.errorMessageMasked = errorMessageMasked
        self.errorType = errorType
        self.httpMethod = httpMethod
        self.id = id
        self.model = model
        self.providerErrorCode = providerErrorCode
        self.requestBytes = requestBytes
        self.requestPath = requestPath
        self.requestPayloadHash = requestPayloadHash
        self.responseBytes = responseBytes
        self.responsePayloadHash = responsePayloadHash
        self.startedAt = startedAt
        self.status = status
        self.streaming = streaming
        self.time = time
        self.tokens = tokens
        self.traceId = traceId
        self.upstreamAccountCode = upstreamAccountCode
        self.upstreamAccountGroupCode = upstreamAccountGroupCode
        self.upstreamAccountGroupId = upstreamAccountGroupId
        self.upstreamAccountGroupName = upstreamAccountGroupName
        self.upstreamAccountId = upstreamAccountId
        self.upstreamAccountName = upstreamAccountName
    }
}

public struct AppRoutingRequestTraceListResponse: Codable {
    public let items: [AppRoutingRequestTrace]?
    public let pageInfo: PageInfo?


    public init(items: [AppRoutingRequestTrace]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AppRoutingSupportedModelEntry: Codable {
    public let models: [String]?
    public let vendorCode: String?


    public init(models: [String]? = nil, vendorCode: String? = nil) {
        self.models = models
        self.vendorCode = vendorCode
    }
}

public struct AppRoutingUsageData: Codable {
    public let latency: String?
    public let requests: String?
    public let time: String?


    public init(latency: String? = nil, requests: String? = nil, time: String? = nil) {
        self.latency = latency
        self.requests = requests
        self.time = time
    }
}

public struct AppRoutingUsageSnapshot: Codable {
    public let chartData: [AppRoutingUsageData]?
    public let modelStats: [AppRoutingModelStats]?


    public init(chartData: [AppRoutingUsageData]? = nil, modelStats: [AppRoutingModelStats]? = nil) {
        self.chartData = chartData
        self.modelStats = modelStats
    }
}

public struct AppRuntimeRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct AppRuntimeSettingsResponse: Codable {
    public let accentColor: String?
    public let adminModules: [String: Any]?
    public let brandColor: String?
    public let communityGroupQrCode: MediaResource?
    public let communityGroupQrCodeEnabled: Bool?
    public let customCss: String?
    public let description: String?
    public let descriptionI18n: [String: String]?
    public let docsUrl: String?
    public let douyinQrCode: MediaResource?
    public let douyinQrCodeEnabled: Bool?
    public let downloads: [String: String]?
    public let favicon: MediaResource?
    public let footerBrandEnabled: Bool?
    public let footerCompanyLinksEnabled: Bool?
    public let footerCopyright: String?
    public let footerCopyrightI18n: [String: String]?
    public let footerLegalEnabled: Bool?
    public let footerNewsletterEnabled: Bool?
    public let footerProductLinksEnabled: Bool?
    public let footerQrCodesEnabled: Bool?
    public let footerResourceLinksEnabled: Bool?
    public let footerSocialBilibiliEnabled: Bool?
    public let footerSocialBilibiliUrl: String?
    public let footerSocialDiscordEnabled: Bool?
    public let footerSocialDiscordUrl: String?
    public let footerSocialDouyinEnabled: Bool?
    public let footerSocialDouyinUrl: String?
    public let footerSocialEmailEnabled: Bool?
    public let footerSocialEmailUrl: String?
    public let footerSocialEnabled: Bool?
    public let footerSocialGithubEnabled: Bool?
    public let footerSocialGithubUrl: String?
    public let footerSocialLinkedinEnabled: Bool?
    public let footerSocialLinkedinUrl: String?
    public let footerSocialTelegramEnabled: Bool?
    public let footerSocialTelegramUrl: String?
    public let footerSocialTwitterEnabled: Bool?
    public let footerSocialTwitterUrl: String?
    public let footerSocialWeiboEnabled: Bool?
    public let footerSocialWeiboUrl: String?
    public let footerSocialXiaohongshuEnabled: Bool?
    public let footerSocialXiaohongshuUrl: String?
    public let footerSocialYoutubeEnabled: Bool?
    public let footerSocialYoutubeUrl: String?
    public let footerSocialZhihuEnabled: Bool?
    public let footerSocialZhihuUrl: String?
    public let homepage: [String: String]?
    public let icon: MediaResource?
    public let icpRecordNumber: String?
    public let icpRecordUrl: String?
    public let logo: MediaResource?
    public let membershipEnabled: Bool?
    public let officialAccountQrCode: MediaResource?
    public let officialAccountQrCodeEnabled: Bool?
    public let policeRecordNumber: String?
    public let policeRecordUrl: String?
    public let privacyUrl: String?
    public let seoDescription: String?
    public let seoDescriptionI18n: [String: String]?
    public let seoTitle: String?
    public let seoTitleI18n: [String: String]?
    public let shortName: String?
    public let shortNameI18n: [String: String]?
    public let siteName: String?
    public let siteNameI18n: [String: String]?
    public let supportUrl: String?
    public let termsUrl: String?
    public let videoChannelQrCode: MediaResource?
    public let videoChannelQrCodeEnabled: Bool?


    public init(accentColor: String? = nil, adminModules: [String: Any]? = nil, brandColor: String? = nil, communityGroupQrCode: MediaResource? = nil, communityGroupQrCodeEnabled: Bool? = nil, customCss: String? = nil, description: String? = nil, descriptionI18n: [String: String]? = nil, docsUrl: String? = nil, douyinQrCode: MediaResource? = nil, douyinQrCodeEnabled: Bool? = nil, downloads: [String: String]? = nil, favicon: MediaResource? = nil, footerBrandEnabled: Bool? = nil, footerCompanyLinksEnabled: Bool? = nil, footerCopyright: String? = nil, footerCopyrightI18n: [String: String]? = nil, footerLegalEnabled: Bool? = nil, footerNewsletterEnabled: Bool? = nil, footerProductLinksEnabled: Bool? = nil, footerQrCodesEnabled: Bool? = nil, footerResourceLinksEnabled: Bool? = nil, footerSocialBilibiliEnabled: Bool? = nil, footerSocialBilibiliUrl: String? = nil, footerSocialDiscordEnabled: Bool? = nil, footerSocialDiscordUrl: String? = nil, footerSocialDouyinEnabled: Bool? = nil, footerSocialDouyinUrl: String? = nil, footerSocialEmailEnabled: Bool? = nil, footerSocialEmailUrl: String? = nil, footerSocialEnabled: Bool? = nil, footerSocialGithubEnabled: Bool? = nil, footerSocialGithubUrl: String? = nil, footerSocialLinkedinEnabled: Bool? = nil, footerSocialLinkedinUrl: String? = nil, footerSocialTelegramEnabled: Bool? = nil, footerSocialTelegramUrl: String? = nil, footerSocialTwitterEnabled: Bool? = nil, footerSocialTwitterUrl: String? = nil, footerSocialWeiboEnabled: Bool? = nil, footerSocialWeiboUrl: String? = nil, footerSocialXiaohongshuEnabled: Bool? = nil, footerSocialXiaohongshuUrl: String? = nil, footerSocialYoutubeEnabled: Bool? = nil, footerSocialYoutubeUrl: String? = nil, footerSocialZhihuEnabled: Bool? = nil, footerSocialZhihuUrl: String? = nil, homepage: [String: String]? = nil, icon: MediaResource? = nil, icpRecordNumber: String? = nil, icpRecordUrl: String? = nil, logo: MediaResource? = nil, membershipEnabled: Bool? = nil, officialAccountQrCode: MediaResource? = nil, officialAccountQrCodeEnabled: Bool? = nil, policeRecordNumber: String? = nil, policeRecordUrl: String? = nil, privacyUrl: String? = nil, seoDescription: String? = nil, seoDescriptionI18n: [String: String]? = nil, seoTitle: String? = nil, seoTitleI18n: [String: String]? = nil, shortName: String? = nil, shortNameI18n: [String: String]? = nil, siteName: String? = nil, siteNameI18n: [String: String]? = nil, supportUrl: String? = nil, termsUrl: String? = nil, videoChannelQrCode: MediaResource? = nil, videoChannelQrCodeEnabled: Bool? = nil) {
        self.accentColor = accentColor
        self.adminModules = adminModules
        self.brandColor = brandColor
        self.communityGroupQrCode = communityGroupQrCode
        self.communityGroupQrCodeEnabled = communityGroupQrCodeEnabled
        self.customCss = customCss
        self.description = description
        self.descriptionI18n = descriptionI18n
        self.docsUrl = docsUrl
        self.douyinQrCode = douyinQrCode
        self.douyinQrCodeEnabled = douyinQrCodeEnabled
        self.downloads = downloads
        self.favicon = favicon
        self.footerBrandEnabled = footerBrandEnabled
        self.footerCompanyLinksEnabled = footerCompanyLinksEnabled
        self.footerCopyright = footerCopyright
        self.footerCopyrightI18n = footerCopyrightI18n
        self.footerLegalEnabled = footerLegalEnabled
        self.footerNewsletterEnabled = footerNewsletterEnabled
        self.footerProductLinksEnabled = footerProductLinksEnabled
        self.footerQrCodesEnabled = footerQrCodesEnabled
        self.footerResourceLinksEnabled = footerResourceLinksEnabled
        self.footerSocialBilibiliEnabled = footerSocialBilibiliEnabled
        self.footerSocialBilibiliUrl = footerSocialBilibiliUrl
        self.footerSocialDiscordEnabled = footerSocialDiscordEnabled
        self.footerSocialDiscordUrl = footerSocialDiscordUrl
        self.footerSocialDouyinEnabled = footerSocialDouyinEnabled
        self.footerSocialDouyinUrl = footerSocialDouyinUrl
        self.footerSocialEmailEnabled = footerSocialEmailEnabled
        self.footerSocialEmailUrl = footerSocialEmailUrl
        self.footerSocialEnabled = footerSocialEnabled
        self.footerSocialGithubEnabled = footerSocialGithubEnabled
        self.footerSocialGithubUrl = footerSocialGithubUrl
        self.footerSocialLinkedinEnabled = footerSocialLinkedinEnabled
        self.footerSocialLinkedinUrl = footerSocialLinkedinUrl
        self.footerSocialTelegramEnabled = footerSocialTelegramEnabled
        self.footerSocialTelegramUrl = footerSocialTelegramUrl
        self.footerSocialTwitterEnabled = footerSocialTwitterEnabled
        self.footerSocialTwitterUrl = footerSocialTwitterUrl
        self.footerSocialWeiboEnabled = footerSocialWeiboEnabled
        self.footerSocialWeiboUrl = footerSocialWeiboUrl
        self.footerSocialXiaohongshuEnabled = footerSocialXiaohongshuEnabled
        self.footerSocialXiaohongshuUrl = footerSocialXiaohongshuUrl
        self.footerSocialYoutubeEnabled = footerSocialYoutubeEnabled
        self.footerSocialYoutubeUrl = footerSocialYoutubeUrl
        self.footerSocialZhihuEnabled = footerSocialZhihuEnabled
        self.footerSocialZhihuUrl = footerSocialZhihuUrl
        self.homepage = homepage
        self.icon = icon
        self.icpRecordNumber = icpRecordNumber
        self.icpRecordUrl = icpRecordUrl
        self.logo = logo
        self.membershipEnabled = membershipEnabled
        self.officialAccountQrCode = officialAccountQrCode
        self.officialAccountQrCodeEnabled = officialAccountQrCodeEnabled
        self.policeRecordNumber = policeRecordNumber
        self.policeRecordUrl = policeRecordUrl
        self.privacyUrl = privacyUrl
        self.seoDescription = seoDescription
        self.seoDescriptionI18n = seoDescriptionI18n
        self.seoTitle = seoTitle
        self.seoTitleI18n = seoTitleI18n
        self.shortName = shortName
        self.shortNameI18n = shortNameI18n
        self.siteName = siteName
        self.siteNameI18n = siteNameI18n
        self.supportUrl = supportUrl
        self.termsUrl = termsUrl
        self.videoChannelQrCode = videoChannelQrCode
        self.videoChannelQrCodeEnabled = videoChannelQrCodeEnabled
    }
}

public struct AuthRuntimeRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CompleteRuntimeInvocationRequest: Codable {
    public let errorCode: String?
    public let errorMessageMasked: String?
    public let errorType: String?
    public let exitCode: String?
    public let finishReason: String?
    public let latencyMs: String?
    public let metadata: [String: String]?
    public let providerConversationId: String?
    public let providerResponseId: String?
    public let providerSessionId: String?
    public let providerStepId: String?
    public let responseJson: [String: String]?
    public let status: String?
    public let ttftMs: String?
    public let usageJson: [String: String]?


    public init(errorCode: String? = nil, errorMessageMasked: String? = nil, errorType: String? = nil, exitCode: String? = nil, finishReason: String? = nil, latencyMs: String? = nil, metadata: [String: String]? = nil, providerConversationId: String? = nil, providerResponseId: String? = nil, providerSessionId: String? = nil, providerStepId: String? = nil, responseJson: [String: String]? = nil, status: String? = nil, ttftMs: String? = nil, usageJson: [String: String]? = nil) {
        self.errorCode = errorCode
        self.errorMessageMasked = errorMessageMasked
        self.errorType = errorType
        self.exitCode = exitCode
        self.finishReason = finishReason
        self.latencyMs = latencyMs
        self.metadata = metadata
        self.providerConversationId = providerConversationId
        self.providerResponseId = providerResponseId
        self.providerSessionId = providerSessionId
        self.providerStepId = providerStepId
        self.responseJson = responseJson
        self.status = status
        self.ttftMs = ttftMs
        self.usageJson = usageJson
    }
}

public struct CreateApiKeyRequest: Codable {
    public let accountGroup: String?
    public let accountGroups: [String]?
    public let chain: [String: Any]?
    public let defaultForRuntime: Bool?
    public let expires: String?
    public let groupRoutingPolicies: [[String: Any]]?
    public let ipLimit: String?
    public let isUnlimitedQuota: Bool?
    public let modalities: [String]?
    public let name: String?
    public let quota: String?


    public init(accountGroup: String? = nil, accountGroups: [String]? = nil, chain: [String: Any]? = nil, defaultForRuntime: Bool? = nil, expires: String? = nil, groupRoutingPolicies: [[String: Any]]? = nil, ipLimit: String? = nil, isUnlimitedQuota: Bool? = nil, modalities: [String]? = nil, name: String? = nil, quota: String? = nil) {
        self.accountGroup = accountGroup
        self.accountGroups = accountGroups
        self.chain = chain
        self.defaultForRuntime = defaultForRuntime
        self.expires = expires
        self.groupRoutingPolicies = groupRoutingPolicies
        self.ipLimit = ipLimit
        self.isUnlimitedQuota = isUnlimitedQuota
        self.modalities = modalities
        self.name = name
        self.quota = quota
    }
}

public struct CreateApiKeyResponse: Codable {
    public let item: AppApiKeyItem?
    public let rawKey: String?


    public init(item: AppApiKeyItem? = nil, rawKey: String? = nil) {
        self.item = item
        self.rawKey = rawKey
    }
}

public struct CreateRuntimeArtifactRequest: Codable {
    public let artifactType: String?
    public let contentJson: [String: String]?
    public let contentText: String?
    public let metadata: [String: String]?
    public let mimeType: String?
    public let name: String?
    public let resource: MediaResource?
    public let sha256: String?
    public let sizeBytes: String?
    public let storageKey: String?


    public init(artifactType: String? = nil, contentJson: [String: String]? = nil, contentText: String? = nil, metadata: [String: String]? = nil, mimeType: String? = nil, name: String? = nil, resource: MediaResource? = nil, sha256: String? = nil, sizeBytes: String? = nil, storageKey: String? = nil) {
        self.artifactType = artifactType
        self.contentJson = contentJson
        self.contentText = contentText
        self.metadata = metadata
        self.mimeType = mimeType
        self.name = name
        self.resource = resource
        self.sha256 = sha256
        self.sizeBytes = sizeBytes
        self.storageKey = storageKey
    }
}

public struct CreateRuntimeEventRequest: Codable {
    public let eventSource: String?
    public let eventType: String?
    public let metadata: [String: String]?
    public let payloadJson: [String: String]?
    public let textDelta: String?


    public init(eventSource: String? = nil, eventType: String? = nil, metadata: [String: String]? = nil, payloadJson: [String: String]? = nil, textDelta: String? = nil) {
        self.eventSource = eventSource
        self.eventType = eventType
        self.metadata = metadata
        self.payloadJson = payloadJson
        self.textDelta = textDelta
    }
}

public struct CreateRuntimeInvocationRequest: Codable {
    public let agentRunId: String?
    public let agentRunStepId: String?
    public let agentSessionId: String?
    public let approvalPolicy: String?
    public let chatItemId: String?
    public let chatTurnId: String?
    public let conversationId: String?
    public let cwd: String?
    public let endpoint: String?
    public let invocationType: String?
    public let metadata: [String: String]?
    public let model: String?
    public let permissionMode: String?
    public let provider: String?
    public let requestJson: [String: String]?
    public let runtime: String?
    public let sandboxPolicy: String?
    public let status: String?
    public let streaming: Bool?
    public let toolCallId: String?
    public let toolName: String?
    public let traceId: String?


    public init(agentRunId: String? = nil, agentRunStepId: String? = nil, agentSessionId: String? = nil, approvalPolicy: String? = nil, chatItemId: String? = nil, chatTurnId: String? = nil, conversationId: String? = nil, cwd: String? = nil, endpoint: String? = nil, invocationType: String? = nil, metadata: [String: String]? = nil, model: String? = nil, permissionMode: String? = nil, provider: String? = nil, requestJson: [String: String]? = nil, runtime: String? = nil, sandboxPolicy: String? = nil, status: String? = nil, streaming: Bool? = nil, toolCallId: String? = nil, toolName: String? = nil, traceId: String? = nil) {
        self.agentRunId = agentRunId
        self.agentRunStepId = agentRunStepId
        self.agentSessionId = agentSessionId
        self.approvalPolicy = approvalPolicy
        self.chatItemId = chatItemId
        self.chatTurnId = chatTurnId
        self.conversationId = conversationId
        self.cwd = cwd
        self.endpoint = endpoint
        self.invocationType = invocationType
        self.metadata = metadata
        self.model = model
        self.permissionMode = permissionMode
        self.provider = provider
        self.requestJson = requestJson
        self.runtime = runtime
        self.sandboxPolicy = sandboxPolicy
        self.status = status
        self.streaming = streaming
        self.toolCallId = toolCallId
        self.toolName = toolName
        self.traceId = traceId
    }
}

public struct DashboardAnnouncement: Codable {
    public let id: String?
    public let text: String?
    public let time: String?
    public let type: String?


    public init(id: String? = nil, text: String? = nil, time: String? = nil, type: String? = nil) {
        self.id = id
        self.text = text
        self.time = time
        self.type = type
    }
}

public struct DashboardChartPoint: Codable {
    public let audioWhisper: Double?
    public let audioWhisperCost: Double?
    public let imageMidjourneyDallE: Double?
    public let imageMidjourneyDallECost: Double?
    public let llmText: Double?
    public let llmTextCost: Double?
    public let musicSuno: Double?
    public let musicSunoCost: Double?
    public let time: String?
    public let videoRunwaySora: Double?
    public let videoRunwaySoraCost: Double?


    public init(audioWhisper: Double? = nil, audioWhisperCost: Double? = nil, imageMidjourneyDallE: Double? = nil, imageMidjourneyDallECost: Double? = nil, llmText: Double? = nil, llmTextCost: Double? = nil, musicSuno: Double? = nil, musicSunoCost: Double? = nil, time: String? = nil, videoRunwaySora: Double? = nil, videoRunwaySoraCost: Double? = nil) {
        self.audioWhisper = audioWhisper
        self.audioWhisperCost = audioWhisperCost
        self.imageMidjourneyDallE = imageMidjourneyDallE
        self.imageMidjourneyDallECost = imageMidjourneyDallECost
        self.llmText = llmText
        self.llmTextCost = llmTextCost
        self.musicSuno = musicSuno
        self.musicSunoCost = musicSunoCost
        self.time = time
        self.videoRunwaySora = videoRunwaySora
        self.videoRunwaySoraCost = videoRunwaySoraCost
    }
}

public struct DashboardConfigurationDomain: Codable {
    public let domain: String?
    public let id: String?
    public let ip: String?
    public let name: String?
    public let remark: String?
    public let status: String?


    public init(domain: String? = nil, id: String? = nil, ip: String? = nil, name: String? = nil, remark: String? = nil, status: String? = nil) {
        self.domain = domain
        self.id = id
        self.ip = ip
        self.name = name
        self.remark = remark
        self.status = status
    }
}

public struct DashboardModalityDistribution: Codable {
    public let modality: String?
    public let requests: String?


    public init(modality: String? = nil, requests: String? = nil) {
        self.modality = modality
        self.requests = requests
    }
}

public struct DashboardOverviewResponse: Codable {
    public let announcements: [DashboardAnnouncement]?
    public let chartData: [DashboardChartPoint]?
    public let configurationDomains: [DashboardConfigurationDomain]?
    public let modalityDistribution: [DashboardModalityDistribution]?
    public let multimodalSparkline: [DashboardSparklinePoint]?
    public let performanceSparkline: [DashboardSparklinePoint]?
    public let requestSparkline: [DashboardSparklinePoint]?
    public let summary: DashboardOverviewSummary?
    public let topModels: [DashboardTopModel]?
    public let warnings: [String]?


    public init(announcements: [DashboardAnnouncement]? = nil, chartData: [DashboardChartPoint]? = nil, configurationDomains: [DashboardConfigurationDomain]? = nil, modalityDistribution: [DashboardModalityDistribution]? = nil, multimodalSparkline: [DashboardSparklinePoint]? = nil, performanceSparkline: [DashboardSparklinePoint]? = nil, requestSparkline: [DashboardSparklinePoint]? = nil, summary: DashboardOverviewSummary? = nil, topModels: [DashboardTopModel]? = nil, warnings: [String]? = nil) {
        self.announcements = announcements
        self.chartData = chartData
        self.configurationDomains = configurationDomains
        self.modalityDistribution = modalityDistribution
        self.multimodalSparkline = multimodalSparkline
        self.performanceSparkline = performanceSparkline
        self.requestSparkline = requestSparkline
        self.summary = summary
        self.topModels = topModels
        self.warnings = warnings
    }
}

public struct DashboardOverviewRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DashboardOverviewSummary: Codable {
    public let audioRequests: String?
    public let availableCredits: Double?
    public let errorCount: String?
    public let imageRequests: String?
    public let musicRequests: String?
    public let requestCount: String?
    public let rpm: Double?
    public let totalRequestCount: String?
    public let totalUsedCredits: Double?
    public let tpm: Double?
    public let usedCredits: Double?
    public let videoRequests: String?


    public init(audioRequests: String? = nil, availableCredits: Double? = nil, errorCount: String? = nil, imageRequests: String? = nil, musicRequests: String? = nil, requestCount: String? = nil, rpm: Double? = nil, totalRequestCount: String? = nil, totalUsedCredits: Double? = nil, tpm: Double? = nil, usedCredits: Double? = nil, videoRequests: String? = nil) {
        self.audioRequests = audioRequests
        self.availableCredits = availableCredits
        self.errorCount = errorCount
        self.imageRequests = imageRequests
        self.musicRequests = musicRequests
        self.requestCount = requestCount
        self.rpm = rpm
        self.totalRequestCount = totalRequestCount
        self.totalUsedCredits = totalUsedCredits
        self.tpm = tpm
        self.usedCredits = usedCredits
        self.videoRequests = videoRequests
    }
}

public struct DashboardSparklinePoint: Codable {
    public let value: Double?


    public init(value: Double? = nil) {
        self.value = value
    }
}

public struct DashboardTopModel: Codable {
    public let cost: Double?
    public let isUp: Bool?
    public let modality: String?
    public let name: String?
    public let rank: String?
    public let requests: String?
    public let supplier: String?
    public let trend: String?


    public init(cost: Double? = nil, isUp: Bool? = nil, modality: String? = nil, name: String? = nil, rank: String? = nil, requests: String? = nil, supplier: String? = nil, trend: String? = nil) {
        self.cost = cost
        self.isUp = isUp
        self.modality = modality
        self.name = name
        self.rank = rank
        self.requests = requests
        self.supplier = supplier
        self.trend = trend
    }
}

public struct FieldError: Codable {
    public let code: Int?
    public let field: String?
    public let i18nKey: String?
    public let message: String?
    public let params: [String: String]?


    public init(code: Int? = nil, field: String? = nil, i18nKey: String? = nil, message: String? = nil, params: [String: String]? = nil) {
        self.code = code
        self.field = field
        self.i18nKey = i18nKey
        self.message = message
        self.params = params
    }
}

public struct GatewayTrace: Codable {
    public let duration: String?
    public let endpoint: String?
    public let id: String?
    public let ip: String?
    public let method: String?
    public let status: Int?
    public let time: String?
    public let upstreamAccount: String?


    public init(duration: String? = nil, endpoint: String? = nil, id: String? = nil, ip: String? = nil, method: String? = nil, status: Int? = nil, time: String? = nil, upstreamAccount: String? = nil) {
        self.duration = duration
        self.endpoint = endpoint
        self.id = id
        self.ip = ip
        self.method = method
        self.status = status
        self.time = time
        self.upstreamAccount = upstreamAccount
    }
}

public struct GatewayTracesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct GatewayTracesPage: Codable {
    public let items: [GatewayTrace]?
    public let pageInfo: PageInfo?


    public init(items: [GatewayTrace]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct InvocationsArtifactsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsArtifactsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsCompletionsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsEventsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsEventsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsEventsStreamRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InvocationsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct MarkNotificationPopupSeenResponse: Codable {
    public let state: String?
    public let updated: Bool?


    public init(state: String? = nil, updated: Bool? = nil) {
        self.state = state
        self.updated = updated
    }
}

public struct MediaAccess: Codable {
    public let expiresAt: String?
    public let visibility: String?


    public init(expiresAt: String? = nil, visibility: String? = nil) {
        self.expiresAt = expiresAt
        self.visibility = visibility
    }
}

public struct MediaAiProvenance: Codable {
    public let generationTaskId: String?
    public let model: String?
    public let moderationStatus: String?
    public let promptId: String?
    public let provenance: String?
    public let provider: String?
    public let safetyLabels: [String]?
    public let seed: String?
    public let sourceMediaIds: [String]?


    public init(generationTaskId: String? = nil, model: String? = nil, moderationStatus: String? = nil, promptId: String? = nil, provenance: String? = nil, provider: String? = nil, safetyLabels: [String]? = nil, seed: String? = nil, sourceMediaIds: [String]? = nil) {
        self.generationTaskId = generationTaskId
        self.model = model
        self.moderationStatus = moderationStatus
        self.promptId = promptId
        self.provenance = provenance
        self.provider = provider
        self.safetyLabels = safetyLabels
        self.seed = seed
        self.sourceMediaIds = sourceMediaIds
    }
}

public struct MediaChecksum: Codable {
    public let algorithm: String?
    public let value: String?


    public init(algorithm: String? = nil, value: String? = nil) {
        self.algorithm = algorithm
        self.value = value
    }
}

public struct MediaResource: Codable {
    public let access: MediaAccess?
    public let ai: MediaAiProvenance?
    public let altText: String?
    public let bucketId: String?
    public let checksum: MediaChecksum?
    public let durationSeconds: Double?
    public let fileName: String?
    public let height: Int?
    public let id: String?
    public let kind: String?
    public let metadata: [String: String]?
    public let mimeType: String?
    public let objectBlobId: String?
    public let objectKey: String?
    public let objectVersion: String?
    public let poster: MediaResource?
    public let publicUrl: String?
    public let sizeBytes: String?
    public let source: String?
    public let thumbnails: [MediaResource]?
    public let title: String?
    public let uri: String?
    public let url: String?
    public let variants: [MediaResource]?
    public let width: Int?


    public init(access: MediaAccess? = nil, ai: MediaAiProvenance? = nil, altText: String? = nil, bucketId: String? = nil, checksum: MediaChecksum? = nil, durationSeconds: Double? = nil, fileName: String? = nil, height: Int? = nil, id: String? = nil, kind: String? = nil, metadata: [String: String]? = nil, mimeType: String? = nil, objectBlobId: String? = nil, objectKey: String? = nil, objectVersion: String? = nil, poster: MediaResource? = nil, publicUrl: String? = nil, sizeBytes: String? = nil, source: String? = nil, thumbnails: [MediaResource]? = nil, title: String? = nil, uri: String? = nil, url: String? = nil, variants: [MediaResource]? = nil, width: Int? = nil) {
        self.access = access
        self.ai = ai
        self.altText = altText
        self.bucketId = bucketId
        self.checksum = checksum
        self.durationSeconds = durationSeconds
        self.fileName = fileName
        self.height = height
        self.id = id
        self.kind = kind
        self.metadata = metadata
        self.mimeType = mimeType
        self.objectBlobId = objectBlobId
        self.objectKey = objectKey
        self.objectVersion = objectVersion
        self.poster = poster
        self.publicUrl = publicUrl
        self.sizeBytes = sizeBytes
        self.source = source
        self.thumbnails = thumbnails
        self.title = title
        self.uri = uri
        self.url = url
        self.variants = variants
        self.width = width
    }
}

public struct NoData: Codable {

    public init() {}
}

public struct NotificationItem: Codable {
    public let actionUrl: String?
    public let appId: String?
    public let archived: Bool?
    public let content: String?
    public let desc: String?
    public let id: String?
    public let popupSeen: Bool?
    public let read: Bool?
    public let showAsPopup: Bool?
    public let time: String?
    public let title: String?
    public let type: String?


    public init(actionUrl: String? = nil, appId: String? = nil, archived: Bool? = nil, content: String? = nil, desc: String? = nil, id: String? = nil, popupSeen: Bool? = nil, read: Bool? = nil, showAsPopup: Bool? = nil, time: String? = nil, title: String? = nil, type: String? = nil) {
        self.actionUrl = actionUrl
        self.appId = appId
        self.archived = archived
        self.content = content
        self.desc = desc
        self.id = id
        self.popupSeen = popupSeen
        self.read = read
        self.showAsPopup = showAsPopup
        self.time = time
        self.title = title
        self.type = type
    }
}

public struct NotificationListResponse: Codable {
    public let items: [NotificationItem]?
    public let pageInfo: PageInfo?


    public init(items: [NotificationItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct NotificationsAcknowledgeCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct NotificationsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct NotificationsPopupSeenCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OfficialPricingCatalogResponse: Codable {
    public let currencies: [OfficialPricingValueFacet]?
    public let groups: [OfficialPricingGroupFacet]?
    public let items: [OfficialPricingRate]?
    public let meters: [OfficialPricingMeterFacet]?
    public let pageInfo: PageInfo?
    public let regions: [OfficialPricingRegionFacet]?
    public let vendors: [OfficialPricingValueFacet]?


    public init(currencies: [OfficialPricingValueFacet]? = nil, groups: [OfficialPricingGroupFacet]? = nil, items: [OfficialPricingRate]? = nil, meters: [OfficialPricingMeterFacet]? = nil, pageInfo: PageInfo? = nil, regions: [OfficialPricingRegionFacet]? = nil, vendors: [OfficialPricingValueFacet]? = nil) {
        self.currencies = currencies
        self.groups = groups
        self.items = items
        self.meters = meters
        self.pageInfo = pageInfo
        self.regions = regions
        self.vendors = vendors
    }
}

public struct OfficialPricingFormula: Codable {
    public let constantUnits: String?
    public let formulaCode: String?
    public let formulaVersion: String?
    public let maximumUnits: String?
    public let minimumUnits: String?
    public let quantityCoefficient: String?
    public let terms: [OfficialPricingFormulaTerm]?


    public init(constantUnits: String? = nil, formulaCode: String? = nil, formulaVersion: String? = nil, maximumUnits: String? = nil, minimumUnits: String? = nil, quantityCoefficient: String? = nil, terms: [OfficialPricingFormulaTerm]? = nil) {
        self.constantUnits = constantUnits
        self.formulaCode = formulaCode
        self.formulaVersion = formulaVersion
        self.maximumUnits = maximumUnits
        self.minimumUnits = minimumUnits
        self.quantityCoefficient = quantityCoefficient
        self.terms = terms
    }
}

public struct OfficialPricingFormulaTerm: Codable {
    public let coefficient: String?
    public let dimensionCode: String?
    public let termCode: String?


    public init(coefficient: String? = nil, dimensionCode: String? = nil, termCode: String? = nil) {
        self.coefficient = coefficient
        self.dimensionCode = dimensionCode
        self.termCode = termCode
    }
}

public struct OfficialPricingGroupFacet: Codable {
    public let code: String?
    public let count: String?
    public let id: String?


    public init(code: String? = nil, count: String? = nil, id: String? = nil) {
        self.code = code
        self.count = count
        self.id = id
    }
}

public struct OfficialPricingMeterFacet: Codable {
    public let code: String?
    public let count: String?
    public let displayName: String?
    public let id: String?
    public let unitCode: String?


    public init(code: String? = nil, count: String? = nil, displayName: String? = nil, id: String? = nil, unitCode: String? = nil) {
        self.code = code
        self.count = count
        self.displayName = displayName
        self.id = id
        self.unitCode = unitCode
    }
}

public struct OfficialPricingRate: Codable {
    public let apiFormat: String?
    public let billability: String?
    public let calculationMode: String?
    public let capabilities: [String]?
    public let catalogKey: String?
    public let chargeTiming: String?
    public let conditions: [OfficialPricingRateCondition]?
    public let contextTokens: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let endpointCode: String?
    public let formula: OfficialPricingFormula?
    public let groupCodes: [String]?
    public let inputModalities: [String]?
    public let maxInputTokens: String?
    public let maxOutputTokens: String?
    public let meterCode: String?
    public let meterDisplayName: String?
    public let minimumQuantity: String?
    public let operationCode: String?
    public let operationDisplayName: String?
    public let operationKind: String?
    public let outputModalities: [String]?
    public let priceBookCode: String?
    public let priceBookVersion: String?
    public let priority: Int?
    public let productCode: String?
    public let productDisplayName: String?
    public let productKind: String?
    public let providerCode: String?
    public let quantityAggregation: String?
    public let quantityKind: String?
    public let quantityStep: String?
    public let rateCode: String?
    public let rateHash: String?
    public let rateVariant: String?
    public let regionCode: String?
    public let resourceCode: String?
    public let resourceType: String?
    public let schedule: [String: Any]?
    public let sourceObservedAt: String?
    public let sourceUrl: String?
    public let supportsJsonSchema: Bool?
    public let supportsStreaming: Bool?
    public let supportsTools: Bool?
    public let tiers: [OfficialPricingRateTier]?
    public let unitCode: String?
    public let unitPrice: String?
    public let unitSize: String?
    public let usageScopes: [String]?
    public let vendorCode: String?


    public init(apiFormat: String? = nil, billability: String? = nil, calculationMode: String? = nil, capabilities: [String]? = nil, catalogKey: String? = nil, chargeTiming: String? = nil, conditions: [OfficialPricingRateCondition]? = nil, contextTokens: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, endpointCode: String? = nil, formula: OfficialPricingFormula? = nil, groupCodes: [String]? = nil, inputModalities: [String]? = nil, maxInputTokens: String? = nil, maxOutputTokens: String? = nil, meterCode: String? = nil, meterDisplayName: String? = nil, minimumQuantity: String? = nil, operationCode: String? = nil, operationDisplayName: String? = nil, operationKind: String? = nil, outputModalities: [String]? = nil, priceBookCode: String? = nil, priceBookVersion: String? = nil, priority: Int? = nil, productCode: String? = nil, productDisplayName: String? = nil, productKind: String? = nil, providerCode: String? = nil, quantityAggregation: String? = nil, quantityKind: String? = nil, quantityStep: String? = nil, rateCode: String? = nil, rateHash: String? = nil, rateVariant: String? = nil, regionCode: String? = nil, resourceCode: String? = nil, resourceType: String? = nil, schedule: [String: Any]? = nil, sourceObservedAt: String? = nil, sourceUrl: String? = nil, supportsJsonSchema: Bool? = nil, supportsStreaming: Bool? = nil, supportsTools: Bool? = nil, tiers: [OfficialPricingRateTier]? = nil, unitCode: String? = nil, unitPrice: String? = nil, unitSize: String? = nil, usageScopes: [String]? = nil, vendorCode: String? = nil) {
        self.apiFormat = apiFormat
        self.billability = billability
        self.calculationMode = calculationMode
        self.capabilities = capabilities
        self.catalogKey = catalogKey
        self.chargeTiming = chargeTiming
        self.conditions = conditions
        self.contextTokens = contextTokens
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.endpointCode = endpointCode
        self.formula = formula
        self.groupCodes = groupCodes
        self.inputModalities = inputModalities
        self.maxInputTokens = maxInputTokens
        self.maxOutputTokens = maxOutputTokens
        self.meterCode = meterCode
        self.meterDisplayName = meterDisplayName
        self.minimumQuantity = minimumQuantity
        self.operationCode = operationCode
        self.operationDisplayName = operationDisplayName
        self.operationKind = operationKind
        self.outputModalities = outputModalities
        self.priceBookCode = priceBookCode
        self.priceBookVersion = priceBookVersion
        self.priority = priority
        self.productCode = productCode
        self.productDisplayName = productDisplayName
        self.productKind = productKind
        self.providerCode = providerCode
        self.quantityAggregation = quantityAggregation
        self.quantityKind = quantityKind
        self.quantityStep = quantityStep
        self.rateCode = rateCode
        self.rateHash = rateHash
        self.rateVariant = rateVariant
        self.regionCode = regionCode
        self.resourceCode = resourceCode
        self.resourceType = resourceType
        self.schedule = schedule
        self.sourceObservedAt = sourceObservedAt
        self.sourceUrl = sourceUrl
        self.supportsJsonSchema = supportsJsonSchema
        self.supportsStreaming = supportsStreaming
        self.supportsTools = supportsTools
        self.tiers = tiers
        self.unitCode = unitCode
        self.unitPrice = unitPrice
        self.unitSize = unitSize
        self.usageScopes = usageScopes
        self.vendorCode = vendorCode
    }
}

public struct OfficialPricingRateCondition: Codable {
    public let dimensionCode: String?
    public let operatorCode: String?
    public let value: String?


    public init(dimensionCode: String? = nil, operatorCode: String? = nil, value: String? = nil) {
        self.dimensionCode = dimensionCode
        self.operatorCode = operatorCode
        self.value = value
    }
}

public struct OfficialPricingRateTier: Codable {
    public let currencyCode: String?
    public let flatAmount: String?
    public let lowerBound: String?
    public let tierCode: String?
    public let unitPrice: String?
    public let unitSize: String?
    public let upperBound: String?


    public init(currencyCode: String? = nil, flatAmount: String? = nil, lowerBound: String? = nil, tierCode: String? = nil, unitPrice: String? = nil, unitSize: String? = nil, upperBound: String? = nil) {
        self.currencyCode = currencyCode
        self.flatAmount = flatAmount
        self.lowerBound = lowerBound
        self.tierCode = tierCode
        self.unitPrice = unitPrice
        self.unitSize = unitSize
        self.upperBound = upperBound
    }
}

public struct OfficialPricingRegionFacet: Codable {
    public let code: String?
    public let count: String?
    public let id: String?


    public init(code: String? = nil, count: String? = nil, id: String? = nil) {
        self.code = code
        self.count = count
        self.id = id
    }
}

public struct OfficialPricingValueFacet: Codable {
    public let code: String?
    public let count: String?
    public let id: String?


    public init(code: String? = nil, count: String? = nil, id: String? = nil) {
        self.code = code
        self.count = count
        self.id = id
    }
}

public struct PageInfo: Codable {
    public let hasMore: Bool?
    public let mode: String?
    public let nextCursor: String?
    public let page: Int?
    public let pageSize: Int?
    public let totalItems: String?
    public let totalPages: Int?


    public init(hasMore: Bool? = nil, mode: String? = nil, nextCursor: String? = nil, page: Int? = nil, pageSize: Int? = nil, totalItems: String? = nil, totalPages: Int? = nil) {
        self.hasMore = hasMore
        self.mode = mode
        self.nextCursor = nextCursor
        self.page = page
        self.pageSize = pageSize
        self.totalItems = totalItems
        self.totalPages = totalPages
    }
}

public struct PricingRatesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ProblemDetail: Codable {
    public let code: Int?
    public let detail: String?
    public let errors: [FieldError]?
    public let i18nKey: String?
    public let instance: String?
    public let locale: String?
    public let status: Int?
    public let title: String?
    public let traceId: String?
    public let type: String?


    public init(code: Int? = nil, detail: String? = nil, errors: [FieldError]? = nil, i18nKey: String? = nil, instance: String? = nil, locale: String? = nil, status: Int? = nil, title: String? = nil, traceId: String? = nil, type: String? = nil) {
        self.code = code
        self.detail = detail
        self.errors = errors
        self.i18nKey = i18nKey
        self.instance = instance
        self.locale = locale
        self.status = status
        self.title = title
        self.traceId = traceId
        self.type = type
    }
}

public struct RoutingAccountGroupsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingApiKeysListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingModelGroupCatalogRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingModelGroupDefaultsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingModelGroupDefaultsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingModelGroupsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingRequestTracesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RoutingUsageRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RuntimeArtifactItem: Codable {
    public let artifactType: String?
    public let contentText: String?
    public let createdAt: String?
    public let id: String?
    public let invocationId: String?
    public let mimeType: String?
    public let name: String?
    public let resource: MediaResource?
    public let sha256: String?
    public let sizeBytes: String?
    public let storageKey: String?


    public init(artifactType: String? = nil, contentText: String? = nil, createdAt: String? = nil, id: String? = nil, invocationId: String? = nil, mimeType: String? = nil, name: String? = nil, resource: MediaResource? = nil, sha256: String? = nil, sizeBytes: String? = nil, storageKey: String? = nil) {
        self.artifactType = artifactType
        self.contentText = contentText
        self.createdAt = createdAt
        self.id = id
        self.invocationId = invocationId
        self.mimeType = mimeType
        self.name = name
        self.resource = resource
        self.sha256 = sha256
        self.sizeBytes = sizeBytes
        self.storageKey = storageKey
    }
}

public struct RuntimeArtifactListResponse: Codable {
    public let items: [RuntimeArtifactItem]?
    public let pageInfo: PageInfo?


    public init(items: [RuntimeArtifactItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct RuntimeArtifactResponse: Codable {
    public let item: RuntimeArtifactItem?


    public init(item: RuntimeArtifactItem? = nil) {
        self.item = item
    }
}

public struct RuntimeEventItem: Codable {
    public let createdAt: String?
    public let eventNo: String?
    public let eventSource: String?
    public let eventType: String?
    public let id: String?
    public let invocationId: String?
    public let payloadJson: [String: String]?
    public let textDelta: String?


    public init(createdAt: String? = nil, eventNo: String? = nil, eventSource: String? = nil, eventType: String? = nil, id: String? = nil, invocationId: String? = nil, payloadJson: [String: String]? = nil, textDelta: String? = nil) {
        self.createdAt = createdAt
        self.eventNo = eventNo
        self.eventSource = eventSource
        self.eventType = eventType
        self.id = id
        self.invocationId = invocationId
        self.payloadJson = payloadJson
        self.textDelta = textDelta
    }
}

public struct RuntimeEventListResponse: Codable {
    public let items: [RuntimeEventItem]?
    public let pageInfo: PageInfo?


    public init(items: [RuntimeEventItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct RuntimeEventResponse: Codable {
    public let item: RuntimeEventItem?


    public init(item: RuntimeEventItem? = nil) {
        self.item = item
    }
}

public struct RuntimeInvocationItem: Codable {
    public let agentRunId: String?
    public let agentRunStepId: String?
    public let agentSessionId: String?
    public let approvalPolicy: String?
    public let attemptNo: String?
    public let chatItemId: String?
    public let chatTurnId: String?
    public let completedAt: String?
    public let conversationId: String?
    public let createdAt: String?
    public let cwd: String?
    public let endpoint: String?
    public let errorCode: String?
    public let errorMessageMasked: String?
    public let errorType: String?
    public let exitCode: String?
    public let finishReason: String?
    public let id: String?
    public let invocationNo: String?
    public let invocationType: String?
    public let latencyMs: String?
    public let model: String?
    public let permissionMode: String?
    public let provider: String?
    public let providerConversationId: String?
    public let providerResponseId: String?
    public let providerSessionId: String?
    public let providerStepId: String?
    public let runtime: String?
    public let sandboxPolicy: String?
    public let startedAt: String?
    public let status: String?
    public let streaming: Bool?
    public let toolCallId: String?
    public let toolName: String?
    public let traceId: String?
    public let ttftMs: String?


    public init(agentRunId: String? = nil, agentRunStepId: String? = nil, agentSessionId: String? = nil, approvalPolicy: String? = nil, attemptNo: String? = nil, chatItemId: String? = nil, chatTurnId: String? = nil, completedAt: String? = nil, conversationId: String? = nil, createdAt: String? = nil, cwd: String? = nil, endpoint: String? = nil, errorCode: String? = nil, errorMessageMasked: String? = nil, errorType: String? = nil, exitCode: String? = nil, finishReason: String? = nil, id: String? = nil, invocationNo: String? = nil, invocationType: String? = nil, latencyMs: String? = nil, model: String? = nil, permissionMode: String? = nil, provider: String? = nil, providerConversationId: String? = nil, providerResponseId: String? = nil, providerSessionId: String? = nil, providerStepId: String? = nil, runtime: String? = nil, sandboxPolicy: String? = nil, startedAt: String? = nil, status: String? = nil, streaming: Bool? = nil, toolCallId: String? = nil, toolName: String? = nil, traceId: String? = nil, ttftMs: String? = nil) {
        self.agentRunId = agentRunId
        self.agentRunStepId = agentRunStepId
        self.agentSessionId = agentSessionId
        self.approvalPolicy = approvalPolicy
        self.attemptNo = attemptNo
        self.chatItemId = chatItemId
        self.chatTurnId = chatTurnId
        self.completedAt = completedAt
        self.conversationId = conversationId
        self.createdAt = createdAt
        self.cwd = cwd
        self.endpoint = endpoint
        self.errorCode = errorCode
        self.errorMessageMasked = errorMessageMasked
        self.errorType = errorType
        self.exitCode = exitCode
        self.finishReason = finishReason
        self.id = id
        self.invocationNo = invocationNo
        self.invocationType = invocationType
        self.latencyMs = latencyMs
        self.model = model
        self.permissionMode = permissionMode
        self.provider = provider
        self.providerConversationId = providerConversationId
        self.providerResponseId = providerResponseId
        self.providerSessionId = providerSessionId
        self.providerStepId = providerStepId
        self.runtime = runtime
        self.sandboxPolicy = sandboxPolicy
        self.startedAt = startedAt
        self.status = status
        self.streaming = streaming
        self.toolCallId = toolCallId
        self.toolName = toolName
        self.traceId = traceId
        self.ttftMs = ttftMs
    }
}

public struct RuntimeInvocationListResponse: Codable {
    public let items: [RuntimeInvocationItem]?
    public let pageInfo: PageInfo?


    public init(items: [RuntimeInvocationItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct RuntimeInvocationResponse: Codable {
    public let item: RuntimeInvocationItem?


    public init(item: RuntimeInvocationItem? = nil) {
        self.item = item
    }
}

public struct SdkWorkApiResponse: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SdkWorkCommandData: Codable {
    public let accepted: Bool?
    public let resourceId: String?
    public let status: String?


    public init(accepted: Bool? = nil, resourceId: String? = nil, status: String? = nil) {
        self.accepted = accepted
        self.resourceId = resourceId
        self.status = status
    }
}

public struct SdkWorkCommandResponse: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SdkWorkListResponse: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SdkWorkPageData: Codable {
    public let items: [[String: Any]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: Any]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct SdkWorkResourceData: Codable {
    public let item: [String: Any]?


    public init(item: [String: Any]? = nil) {
        self.item = item
    }
}

public struct SdkWorkResourceResponse: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SettingsDataResponse: Codable {
    public let language: String?
    public let notifications: SettingsNotifications?
    public let timezone: String?
    public let webhookUrl: String?


    public init(language: String? = nil, notifications: SettingsNotifications? = nil, timezone: String? = nil, webhookUrl: String? = nil) {
        self.language = language
        self.notifications = notifications
        self.timezone = timezone
        self.webhookUrl = webhookUrl
    }
}

public struct SettingsNotifications: Codable {
    public let apiMonitor: Bool?
    public let billReminder: Bool?
    public let quotaWarning: Bool?


    public init(apiMonitor: Bool? = nil, billReminder: Bool? = nil, quotaWarning: Bool? = nil) {
        self.apiMonitor = apiMonitor
        self.billReminder = billReminder
        self.quotaWarning = quotaWarning
    }
}

public struct SettlementBill: Codable {
    public let endDate: String?
    public let id: String?
    public let period: String?
    public let startDate: String?
    public let status: String?
    public let totalCost: String?
    public let totalTokens: String?


    public init(endDate: String? = nil, id: String? = nil, period: String? = nil, startDate: String? = nil, status: String? = nil, totalCost: String? = nil, totalTokens: String? = nil) {
        self.endDate = endDate
        self.id = id
        self.period = period
        self.startDate = startDate
        self.status = status
        self.totalCost = totalCost
        self.totalTokens = totalTokens
    }
}

public struct SettlementChartPoint: Codable {
    public let audio: MediaResource?
    public let day: String?
    public let image: MediaResource?
    public let music: MediaResource?
    public let text: String?
    public let video: MediaResource?


    public init(audio: MediaResource? = nil, day: String? = nil, image: MediaResource? = nil, music: MediaResource? = nil, text: String? = nil, video: MediaResource? = nil) {
        self.audio = audio
        self.day = day
        self.image = image
        self.music = music
        self.text = text
        self.video = video
    }
}

public struct SettlementsDashboardRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SettlementsDashboardSnapshot: Codable {
    public let bills: [SettlementBill]?
    public let chartData: [SettlementChartPoint]?


    public init(bills: [SettlementBill]? = nil, chartData: [SettlementChartPoint]? = nil) {
        self.bills = bills
        self.chartData = chartData
    }
}

public struct UpdateApiKeyRequest: Codable {
    public let accountGroup: String?
    public let accountGroups: [String]?
    public let chain: [String: Any]?
    public let defaultForRuntime: Bool?
    public let expires: String?
    public let groupRoutingPolicies: [[String: Any]]?
    public let ipLimit: String?
    public let isUnlimitedQuota: Bool?
    public let modalities: [String]?
    public let name: String?
    public let quota: String?


    public init(accountGroup: String? = nil, accountGroups: [String]? = nil, chain: [String: Any]? = nil, defaultForRuntime: Bool? = nil, expires: String? = nil, groupRoutingPolicies: [[String: Any]]? = nil, ipLimit: String? = nil, isUnlimitedQuota: Bool? = nil, modalities: [String]? = nil, name: String? = nil, quota: String? = nil) {
        self.accountGroup = accountGroup
        self.accountGroups = accountGroups
        self.chain = chain
        self.defaultForRuntime = defaultForRuntime
        self.expires = expires
        self.groupRoutingPolicies = groupRoutingPolicies
        self.ipLimit = ipLimit
        self.isUnlimitedQuota = isUnlimitedQuota
        self.modalities = modalities
        self.name = name
        self.quota = quota
    }
}

public struct UpdateApiKeyResponse: Codable {
    public let item: AppApiKeyItem?


    public init(item: AppApiKeyItem? = nil) {
        self.item = item
    }
}

public struct UpdateSettingsNotificationsRequest: Codable {
    public let apiMonitor: Bool?
    public let billReminder: Bool?
    public let quotaWarning: Bool?


    public init(apiMonitor: Bool? = nil, billReminder: Bool? = nil, quotaWarning: Bool? = nil) {
        self.apiMonitor = apiMonitor
        self.billReminder = billReminder
        self.quotaWarning = quotaWarning
    }
}

public struct UpdateSettingsRequest: Codable {
    public let language: String?
    public let notifications: UpdateSettingsNotificationsRequest?
    public let timezone: String?
    public let webhookUrl: String?


    public init(language: String? = nil, notifications: UpdateSettingsNotificationsRequest? = nil, timezone: String? = nil, webhookUrl: String? = nil) {
        self.language = language
        self.notifications = notifications
        self.timezone = timezone
        self.webhookUrl = webhookUrl
    }
}

public struct UpdateSettingsResponse: Codable {
    public let success: Bool?


    public init(success: Bool? = nil) {
        self.success = success
    }
}

public struct UsageLogItem: Codable {
    public let baseInputPrice: String?
    public let baseOutputPrice: String?
    public let cacheReadPrice: String?
    public let cacheReadTokens: String?
    public let cost: String?
    public let currency: String?
    public let errorCode: String?
    public let errorMessage: String?
    public let errorType: String?
    public let gatewayRequestId: String?
    public let group: String?
    public let httpStatus: Int?
    public let id: String?
    public let inputTokens: String?
    public let ip: String?
    public let isStream: Bool?
    public let membershipSeatAssignmentId: String?
    public let membershipSeatNo: String?
    public let membershipSubscriptionId: String?
    public let membershipSubscriptionStatus: String?
    public let model: String?
    public let multiplier: String?
    public let originalCurrencyAmount: String?
    public let originalCurrencyCode: String?
    public let outputTokens: String?
    public let path: String?
    public let points: String?
    public let providerNativeModel: String?
    public let reasoningEffort: String?
    public let regionCode: String?
    public let requestedModelCatalogKey: String?
    public let status: String?
    public let time: String?
    public let tokenName: String?
    public let totalTime: String?
    public let ttft: String?
    public let type: String?
    public let unitSize: String?
    public let userAgent: String?


    public init(baseInputPrice: String? = nil, baseOutputPrice: String? = nil, cacheReadPrice: String? = nil, cacheReadTokens: String? = nil, cost: String? = nil, currency: String? = nil, errorCode: String? = nil, errorMessage: String? = nil, errorType: String? = nil, gatewayRequestId: String? = nil, group: String? = nil, httpStatus: Int? = nil, id: String? = nil, inputTokens: String? = nil, ip: String? = nil, isStream: Bool? = nil, membershipSeatAssignmentId: String? = nil, membershipSeatNo: String? = nil, membershipSubscriptionId: String? = nil, membershipSubscriptionStatus: String? = nil, model: String? = nil, multiplier: String? = nil, originalCurrencyAmount: String? = nil, originalCurrencyCode: String? = nil, outputTokens: String? = nil, path: String? = nil, points: String? = nil, providerNativeModel: String? = nil, reasoningEffort: String? = nil, regionCode: String? = nil, requestedModelCatalogKey: String? = nil, status: String? = nil, time: String? = nil, tokenName: String? = nil, totalTime: String? = nil, ttft: String? = nil, type: String? = nil, unitSize: String? = nil, userAgent: String? = nil) {
        self.baseInputPrice = baseInputPrice
        self.baseOutputPrice = baseOutputPrice
        self.cacheReadPrice = cacheReadPrice
        self.cacheReadTokens = cacheReadTokens
        self.cost = cost
        self.currency = currency
        self.errorCode = errorCode
        self.errorMessage = errorMessage
        self.errorType = errorType
        self.gatewayRequestId = gatewayRequestId
        self.group = group
        self.httpStatus = httpStatus
        self.id = id
        self.inputTokens = inputTokens
        self.ip = ip
        self.isStream = isStream
        self.membershipSeatAssignmentId = membershipSeatAssignmentId
        self.membershipSeatNo = membershipSeatNo
        self.membershipSubscriptionId = membershipSubscriptionId
        self.membershipSubscriptionStatus = membershipSubscriptionStatus
        self.model = model
        self.multiplier = multiplier
        self.originalCurrencyAmount = originalCurrencyAmount
        self.originalCurrencyCode = originalCurrencyCode
        self.outputTokens = outputTokens
        self.path = path
        self.points = points
        self.providerNativeModel = providerNativeModel
        self.reasoningEffort = reasoningEffort
        self.regionCode = regionCode
        self.requestedModelCatalogKey = requestedModelCatalogKey
        self.status = status
        self.time = time
        self.tokenName = tokenName
        self.totalTime = totalTime
        self.ttft = ttft
        self.type = type
        self.unitSize = unitSize
        self.userAgent = userAgent
    }
}

public struct UsageLogsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UsageLogsResponse: Codable {
    public let items: [UsageLogItem]?
    public let pageInfo: PageInfo?


    public init(items: [UsageLogItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UsersSettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UsersSettingsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}
