import Foundation

public struct AdminAnalyticsInsight: Codable {
    public let detail: String?
    public let key: String?
    public let severity: String?
    public let title: String?
    public let value: String?


    public init(detail: String? = nil, key: String? = nil, severity: String? = nil, title: String? = nil, value: String? = nil) {
        self.detail = detail
        self.key = key
        self.severity = severity
        self.title = title
        self.value = value
    }
}

public struct AdminAnalyticsModelRankItem: Codable {
    public let averageTokensPerRequest: String?
    public let catalogKey: String?
    public let errorRate: String?
    public let modality: String?
    public let model: String?
    public let points: String?
    public let rank: Int?
    public let requestCount: String?
    public let totalTokens: String?
    public let upstreamCost: String?
    public let userCount: String?
    public let vendor: String?


    public init(averageTokensPerRequest: String? = nil, catalogKey: String? = nil, errorRate: String? = nil, modality: String? = nil, model: String? = nil, points: String? = nil, rank: Int? = nil, requestCount: String? = nil, totalTokens: String? = nil, upstreamCost: String? = nil, userCount: String? = nil, vendor: String? = nil) {
        self.averageTokensPerRequest = averageTokensPerRequest
        self.catalogKey = catalogKey
        self.errorRate = errorRate
        self.modality = modality
        self.model = model
        self.points = points
        self.rank = rank
        self.requestCount = requestCount
        self.totalTokens = totalTokens
        self.upstreamCost = upstreamCost
        self.userCount = userCount
        self.vendor = vendor
    }
}

public struct AdminAnalyticsModelRankings: Codable {
    public let points: [AdminAnalyticsModelRankItem]?
    public let requests: [AdminAnalyticsModelRankItem]?
    public let tokens: [AdminAnalyticsModelRankItem]?


    public init(points: [AdminAnalyticsModelRankItem]? = nil, requests: [AdminAnalyticsModelRankItem]? = nil, tokens: [AdminAnalyticsModelRankItem]? = nil) {
        self.points = points
        self.requests = requests
        self.tokens = tokens
    }
}

public struct AdminAnalyticsOverview: Codable {
    public let endTime: String?
    public let insights: [AdminAnalyticsInsight]?
    public let modalityDistribution: [AdminAnalyticsPieItem]?
    public let modelDistribution: [AdminAnalyticsPieItem]?
    public let modelRankings: AdminAnalyticsModelRankings?
    public let rankingSize: Int?
    public let startTime: String?
    public let summary: AdminAnalyticsSummary?
    public let timeRange: String?
    public let trend: [AdminAnalyticsTrendPoint]?
    public let userRankings: AdminAnalyticsUserRankings?


    public init(endTime: String? = nil, insights: [AdminAnalyticsInsight]? = nil, modalityDistribution: [AdminAnalyticsPieItem]? = nil, modelDistribution: [AdminAnalyticsPieItem]? = nil, modelRankings: AdminAnalyticsModelRankings? = nil, rankingSize: Int? = nil, startTime: String? = nil, summary: AdminAnalyticsSummary? = nil, timeRange: String? = nil, trend: [AdminAnalyticsTrendPoint]? = nil, userRankings: AdminAnalyticsUserRankings? = nil) {
        self.endTime = endTime
        self.insights = insights
        self.modalityDistribution = modalityDistribution
        self.modelDistribution = modelDistribution
        self.modelRankings = modelRankings
        self.rankingSize = rankingSize
        self.startTime = startTime
        self.summary = summary
        self.timeRange = timeRange
        self.trend = trend
        self.userRankings = userRankings
    }
}

public struct AdminAnalyticsPieItem: Codable {
    public let color: String?
    public let name: String?
    public let value: String?


    public init(color: String? = nil, name: String? = nil, value: String? = nil) {
        self.color = color
        self.name = name
        self.value = value
    }
}

public struct AdminAnalyticsSummary: Codable {
    public let activeModels: String?
    public let activeUsers: String?
    public let averagePointsPerRequest: String?
    public let averageTokensPerRequest: String?
    public let errorRate: String?
    public let failedRequests: String?
    public let successfulRequests: String?
    public let totalPoints: String?
    public let totalRequests: String?
    public let totalTokens: String?
    public let totalUsers: String?
    public let upstreamCost: String?


    public init(activeModels: String? = nil, activeUsers: String? = nil, averagePointsPerRequest: String? = nil, averageTokensPerRequest: String? = nil, errorRate: String? = nil, failedRequests: String? = nil, successfulRequests: String? = nil, totalPoints: String? = nil, totalRequests: String? = nil, totalTokens: String? = nil, totalUsers: String? = nil, upstreamCost: String? = nil) {
        self.activeModels = activeModels
        self.activeUsers = activeUsers
        self.averagePointsPerRequest = averagePointsPerRequest
        self.averageTokensPerRequest = averageTokensPerRequest
        self.errorRate = errorRate
        self.failedRequests = failedRequests
        self.successfulRequests = successfulRequests
        self.totalPoints = totalPoints
        self.totalRequests = totalRequests
        self.totalTokens = totalTokens
        self.totalUsers = totalUsers
        self.upstreamCost = upstreamCost
    }
}

public struct AdminAnalyticsTrendPoint: Codable {
    public let points: String?
    public let requests: String?
    public let time: String?
    public let tokens: String?
    public let users: String?


    public init(points: String? = nil, requests: String? = nil, time: String? = nil, tokens: String? = nil, users: String? = nil) {
        self.points = points
        self.requests = requests
        self.time = time
        self.tokens = tokens
        self.users = users
    }
}

public struct AdminAnalyticsUserRankItem: Codable {
    public let email: String?
    public let modelDistribution: [AdminAnalyticsPieItem]?
    public let points: String?
    public let rank: Int?
    public let requestCount: String?
    public let totalTokens: String?
    public let userId: String?
    public let userName: String?


    public init(email: String? = nil, modelDistribution: [AdminAnalyticsPieItem]? = nil, points: String? = nil, rank: Int? = nil, requestCount: String? = nil, totalTokens: String? = nil, userId: String? = nil, userName: String? = nil) {
        self.email = email
        self.modelDistribution = modelDistribution
        self.points = points
        self.rank = rank
        self.requestCount = requestCount
        self.totalTokens = totalTokens
        self.userId = userId
        self.userName = userName
    }
}

public struct AdminAnalyticsUserRankings: Codable {
    public let points: [AdminAnalyticsUserRankItem]?
    public let requests: [AdminAnalyticsUserRankItem]?
    public let tokens: [AdminAnalyticsUserRankItem]?


    public init(points: [AdminAnalyticsUserRankItem]? = nil, requests: [AdminAnalyticsUserRankItem]? = nil, tokens: [AdminAnalyticsUserRankItem]? = nil) {
        self.points = points
        self.requests = requests
        self.tokens = tokens
    }
}

public struct AdminAppSettingsResponse: Codable {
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

public struct AdminAppSettingsUpdateRequest: Codable {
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

public struct AdminAuthInviteCodePolicy: Codable {
    public let loginRequired: Bool?
    public let registerRequired: Bool?


    public init(loginRequired: Bool? = nil, registerRequired: Bool? = nil) {
        self.loginRequired = loginRequired
        self.registerRequired = registerRequired
    }
}

public struct AdminAuthInviteCodePolicyUpdateRequest: Codable {
    public let loginRequired: Bool?
    public let registerRequired: Bool?


    public init(loginRequired: Bool? = nil, registerRequired: Bool? = nil) {
        self.loginRequired = loginRequired
        self.registerRequired = registerRequired
    }
}

public struct AdminAuthSettingsResponse: Codable {
    public let accountScopePolicy: [String: Any]?
    public let inviteCodePolicy: AdminAuthInviteCodePolicy?
    public let leftRailMode: String?
    public let loginMethods: [String]?
    public let oauthLoginEnabled: Bool?
    public let oauthProviders: [String]?
    public let oauthRegion: String?
    public let qrLoginEnabled: Bool?
    public let qrLoginType: String?
    public let recoveryMethods: [String]?
    public let registerMethods: [String]?
    public let sessionTtlDays: Int?
    public let sessionTtlDaysMax: Int?
    public let verificationPolicy: [String: String]?
    public let wechat: [String: String]?


    public init(accountScopePolicy: [String: Any]? = nil, inviteCodePolicy: AdminAuthInviteCodePolicy? = nil, leftRailMode: String? = nil, loginMethods: [String]? = nil, oauthLoginEnabled: Bool? = nil, oauthProviders: [String]? = nil, oauthRegion: String? = nil, qrLoginEnabled: Bool? = nil, qrLoginType: String? = nil, recoveryMethods: [String]? = nil, registerMethods: [String]? = nil, sessionTtlDays: Int? = nil, sessionTtlDaysMax: Int? = nil, verificationPolicy: [String: String]? = nil, wechat: [String: String]? = nil) {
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
        self.sessionTtlDays = sessionTtlDays
        self.sessionTtlDaysMax = sessionTtlDaysMax
        self.verificationPolicy = verificationPolicy
        self.wechat = wechat
    }
}

public struct AdminAuthSettingsUpdateRequest: Codable {
    public let accountScopePolicy: [String: Any]?
    public let inviteCodePolicy: AdminAuthInviteCodePolicyUpdateRequest?
    public let leftRailMode: String?
    public let loginMethods: [String]?
    public let oauthLoginEnabled: Bool?
    public let oauthProviders: [String]?
    public let oauthRegion: String?
    public let qrLoginEnabled: Bool?
    public let qrLoginType: String?
    public let recoveryMethods: [String]?
    public let registerMethods: [String]?
    public let sessionTtlDays: Int?
    public let verificationPolicy: [String: String]?
    public let wechat: [String: String]?


    public init(accountScopePolicy: [String: Any]? = nil, inviteCodePolicy: AdminAuthInviteCodePolicyUpdateRequest? = nil, leftRailMode: String? = nil, loginMethods: [String]? = nil, oauthLoginEnabled: Bool? = nil, oauthProviders: [String]? = nil, oauthRegion: String? = nil, qrLoginEnabled: Bool? = nil, qrLoginType: String? = nil, recoveryMethods: [String]? = nil, registerMethods: [String]? = nil, sessionTtlDays: Int? = nil, verificationPolicy: [String: String]? = nil, wechat: [String: String]? = nil) {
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
        self.sessionTtlDays = sessionTtlDays
        self.verificationPolicy = verificationPolicy
        self.wechat = wechat
    }
}

public struct AdminDashboardOverview: Codable {
    public let activeUsers: String?
    public let modelDistribution: [AdminDashboardPieChartItem]?
    public let multimodal: [AdminDashboardPieChartItem]?
    public let recentUsage: [AdminDashboardRecentUsageItem]?
    public let traffic: [AdminDashboardTrafficItem]?
    public let userConsumption: [AdminDashboardPieChartItem]?


    public init(activeUsers: String? = nil, modelDistribution: [AdminDashboardPieChartItem]? = nil, multimodal: [AdminDashboardPieChartItem]? = nil, recentUsage: [AdminDashboardRecentUsageItem]? = nil, traffic: [AdminDashboardTrafficItem]? = nil, userConsumption: [AdminDashboardPieChartItem]? = nil) {
        self.activeUsers = activeUsers
        self.modelDistribution = modelDistribution
        self.multimodal = multimodal
        self.recentUsage = recentUsage
        self.traffic = traffic
        self.userConsumption = userConsumption
    }
}

public struct AdminDashboardPieChartItem: Codable {
    public let color: String?
    public let name: String?
    public let value: Double?


    public init(color: String? = nil, name: String? = nil, value: Double? = nil) {
        self.color = color
        self.name = name
        self.value = value
    }
}

public struct AdminDashboardRecentUsageItem: Codable {
    public let billingMode: String?
    public let cost: String?
    public let id: String?
    public let isApiUser: Bool?
    public let model: String?
    public let status: String?
    public let time: String?
    public let type: String?
    public let usageCount: Double?
    public let usageIn: Double?
    public let usageOut: Double?
    public let user: String?


    public init(billingMode: String? = nil, cost: String? = nil, id: String? = nil, isApiUser: Bool? = nil, model: String? = nil, status: String? = nil, time: String? = nil, type: String? = nil, usageCount: Double? = nil, usageIn: Double? = nil, usageOut: Double? = nil, user: String? = nil) {
        self.billingMode = billingMode
        self.cost = cost
        self.id = id
        self.isApiUser = isApiUser
        self.model = model
        self.status = status
        self.time = time
        self.type = type
        self.usageCount = usageCount
        self.usageIn = usageIn
        self.usageOut = usageOut
        self.user = user
    }
}

public struct AdminDashboardTrafficItem: Codable {
    public let cost: Double?
    public let requests: Double?
    public let time: String?
    public let tokens: Double?


    public init(cost: Double? = nil, requests: Double? = nil, time: String? = nil, tokens: Double? = nil) {
        self.cost = cost
        self.requests = requests
        self.time = time
        self.tokens = tokens
    }
}

public struct AdminDefaultRegionItem: Codable {
    public let catalogKey: String?
    public let createdAt: String?
    public let currencyCode: String?
    public let defaultRegionCode: String?
    public let description: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let id: String?
    public let productCode: String?
    public let providerCode: String?
    public let resourceCode: String?
    public let status: String?
    public let updatedAt: String?
    public let vendorCode: String?
    public let version: String?


    public init(catalogKey: String? = nil, createdAt: String? = nil, currencyCode: String? = nil, defaultRegionCode: String? = nil, description: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, id: String? = nil, productCode: String? = nil, providerCode: String? = nil, resourceCode: String? = nil, status: String? = nil, updatedAt: String? = nil, vendorCode: String? = nil, version: String? = nil) {
        self.catalogKey = catalogKey
        self.createdAt = createdAt
        self.currencyCode = currencyCode
        self.defaultRegionCode = defaultRegionCode
        self.description = description
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.id = id
        self.productCode = productCode
        self.providerCode = providerCode
        self.resourceCode = resourceCode
        self.status = status
        self.updatedAt = updatedAt
        self.vendorCode = vendorCode
        self.version = version
    }
}

public struct AdminDefaultRegionListResponse: Codable {
    public let items: [AdminDefaultRegionItem]?
    public let pageInfo: PageInfo?


    public init(items: [AdminDefaultRegionItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminExchangeRule: Codable {
    public let id: String?
    public let rate: String?
    public let sourceAssetType: String?
    public let status: String?
    public let targetAssetType: String?


    public init(id: String? = nil, rate: String? = nil, sourceAssetType: String? = nil, status: String? = nil, targetAssetType: String? = nil) {
        self.id = id
        self.rate = rate
        self.sourceAssetType = sourceAssetType
        self.status = status
        self.targetAssetType = targetAssetType
    }
}

public struct AdminExchangeRuleListResponse: Codable {
    public let items: [AdminExchangeRule]?
    public let pageInfo: PageInfo?


    public init(items: [AdminExchangeRule]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminFirewallRuleCreateRequest: Codable {
    public let reason: String?
    public let type: String?
    public let value: String?


    public init(reason: String? = nil, type: String? = nil, value: String? = nil) {
        self.reason = reason
        self.type = type
        self.value = value
    }
}

public struct AdminIpLimitCreateRequest: Codable {
    public let blockDuration: String?
    public let rpm: Double?
    public let rps: Double?
    public let ruleName: String?
    public let targetIp: String?


    public init(blockDuration: String? = nil, rpm: Double? = nil, rps: Double? = nil, ruleName: String? = nil, targetIp: String? = nil) {
        self.blockDuration = blockDuration
        self.rpm = rpm
        self.rps = rps
        self.ruleName = ruleName
        self.targetIp = targetIp
    }
}

public struct AdminModelLimitCreateRequest: Codable {
    public let accountGroup: String?
    public let model: String?
    public let rpm: Double?
    public let tpm: String?


    public init(accountGroup: String? = nil, model: String? = nil, rpm: Double? = nil, tpm: String? = nil) {
        self.accountGroup = accountGroup
        self.model = model
        self.rpm = rpm
        self.tpm = tpm
    }
}

public struct AdminOfficialRateAnchor: Codable {
    public let catalogKey: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let meterCode: String?
    public let meterDisplayName: String?
    public let operationCode: String?
    public let productCode: String?
    public let providerCode: String?
    public let rateCode: String?
    public let regionCode: String?
    public let resourceCode: String?
    public let resourceType: String?
    public let unitCode: String?
    public let unitPrice: String?
    public let unitSize: String?
    public let vendorCode: String?


    public init(catalogKey: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, meterCode: String? = nil, meterDisplayName: String? = nil, operationCode: String? = nil, productCode: String? = nil, providerCode: String? = nil, rateCode: String? = nil, regionCode: String? = nil, resourceCode: String? = nil, resourceType: String? = nil, unitCode: String? = nil, unitPrice: String? = nil, unitSize: String? = nil, vendorCode: String? = nil) {
        self.catalogKey = catalogKey
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.meterCode = meterCode
        self.meterDisplayName = meterDisplayName
        self.operationCode = operationCode
        self.productCode = productCode
        self.providerCode = providerCode
        self.rateCode = rateCode
        self.regionCode = regionCode
        self.resourceCode = resourceCode
        self.resourceType = resourceType
        self.unitCode = unitCode
        self.unitPrice = unitPrice
        self.unitSize = unitSize
        self.vendorCode = vendorCode
    }
}

public struct AdminPriceSettingResolution: Codable {
    public let currencyCode: String?
    public let official: AdminOfficialRateAnchor?
    public let pricingPlanCode: String?
    public let pricingPlanId: String?
    public let regionCode: String?
    public let regionFallback: Bool?
    public let resolvedUnitPrice: String?
    public let rule: AdminPricingRule?
    public let source: String?


    public init(currencyCode: String? = nil, official: AdminOfficialRateAnchor? = nil, pricingPlanCode: String? = nil, pricingPlanId: String? = nil, regionCode: String? = nil, regionFallback: Bool? = nil, resolvedUnitPrice: String? = nil, rule: AdminPricingRule? = nil, source: String? = nil) {
        self.currencyCode = currencyCode
        self.official = official
        self.pricingPlanCode = pricingPlanCode
        self.pricingPlanId = pricingPlanId
        self.regionCode = regionCode
        self.regionFallback = regionFallback
        self.resolvedUnitPrice = resolvedUnitPrice
        self.rule = rule
        self.source = source
    }
}

public struct AdminPricingPlan: Codable {
    public let basePriceSide: String?
    public let chargeMode: String?
    public let createdAt: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let fallbackPolicy: String?
    public let id: String?
    public let minimumChargeAmount: String?
    public let planCode: String?
    public let planName: String?
    public let roundingMode: String?
    public let settlementMode: String?
    public let status: String?
    public let updatedAt: String?
    public let version: String?


    public init(basePriceSide: String? = nil, chargeMode: String? = nil, createdAt: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, fallbackPolicy: String? = nil, id: String? = nil, minimumChargeAmount: String? = nil, planCode: String? = nil, planName: String? = nil, roundingMode: String? = nil, settlementMode: String? = nil, status: String? = nil, updatedAt: String? = nil, version: String? = nil) {
        self.basePriceSide = basePriceSide
        self.chargeMode = chargeMode
        self.createdAt = createdAt
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.fallbackPolicy = fallbackPolicy
        self.id = id
        self.minimumChargeAmount = minimumChargeAmount
        self.planCode = planCode
        self.planName = planName
        self.roundingMode = roundingMode
        self.settlementMode = settlementMode
        self.status = status
        self.updatedAt = updatedAt
        self.version = version
    }
}

public struct AdminPricingPlanListResponse: Codable {
    public let items: [AdminPricingPlan]?
    public let pageInfo: PageInfo?


    public init(items: [AdminPricingPlan]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminPricingRule: Codable {
    public let catalogKey: String?
    public let conditions: [[String: Any]]?
    public let createdAt: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let formulaMode: String?
    public let id: String?
    public let markupAmount: String?
    public let meterCode: String?
    public let multiplier: String?
    public let operationCode: String?
    public let planCode: String?
    public let pricingPlanId: String?
    public let priority: Int?
    public let productCode: String?
    public let providerCode: String?
    public let regionCode: String?
    public let ruleCode: String?
    public let schedule: [String: Any]?
    public let status: String?
    public let unitPriceOverride: String?
    public let updatedAt: String?


    public init(catalogKey: String? = nil, conditions: [[String: Any]]? = nil, createdAt: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, formulaMode: String? = nil, id: String? = nil, markupAmount: String? = nil, meterCode: String? = nil, multiplier: String? = nil, operationCode: String? = nil, planCode: String? = nil, pricingPlanId: String? = nil, priority: Int? = nil, productCode: String? = nil, providerCode: String? = nil, regionCode: String? = nil, ruleCode: String? = nil, schedule: [String: Any]? = nil, status: String? = nil, unitPriceOverride: String? = nil, updatedAt: String? = nil) {
        self.catalogKey = catalogKey
        self.conditions = conditions
        self.createdAt = createdAt
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.formulaMode = formulaMode
        self.id = id
        self.markupAmount = markupAmount
        self.meterCode = meterCode
        self.multiplier = multiplier
        self.operationCode = operationCode
        self.planCode = planCode
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.productCode = productCode
        self.providerCode = providerCode
        self.regionCode = regionCode
        self.ruleCode = ruleCode
        self.schedule = schedule
        self.status = status
        self.unitPriceOverride = unitPriceOverride
        self.updatedAt = updatedAt
    }
}

public struct AdminPricingRuleListResponse: Codable {
    public let items: [AdminPricingRule]?
    public let pageInfo: PageInfo?


    public init(items: [AdminPricingRule]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminRateCard: Codable {
    public let createdAt: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let id: String?
    public let planCode: String?
    public let planName: String?
    public let pricingPlanId: String?
    public let priority: Int?
    public let status: String?
    public let subjectCode: String?
    public let subjectId: String?
    public let subjectType: String?
    public let updatedAt: String?


    public init(createdAt: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, id: String? = nil, planCode: String? = nil, planName: String? = nil, pricingPlanId: String? = nil, priority: Int? = nil, status: String? = nil, subjectCode: String? = nil, subjectId: String? = nil, subjectType: String? = nil, updatedAt: String? = nil) {
        self.createdAt = createdAt
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.id = id
        self.planCode = planCode
        self.planName = planName
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.status = status
        self.subjectCode = subjectCode
        self.subjectId = subjectId
        self.subjectType = subjectType
        self.updatedAt = updatedAt
    }
}

public struct AdminRateCardListResponse: Codable {
    public let items: [AdminRateCard]?
    public let pageInfo: PageInfo?


    public init(items: [AdminRateCard]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminRechargePackage: Codable {

    public init() {}
}

public struct AdminRechargeRecord: Codable {
    public let amount: String?
    public let id: String?
    public let method: String?
    public let status: String?
    public let time: String?
    public let tradeNo: String?
    public let usdCredited: String?
    public let user: String?
    public let userId: String?


    public init(amount: String? = nil, id: String? = nil, method: String? = nil, status: String? = nil, time: String? = nil, tradeNo: String? = nil, usdCredited: String? = nil, user: String? = nil, userId: String? = nil) {
        self.amount = amount
        self.id = id
        self.method = method
        self.status = status
        self.time = time
        self.tradeNo = tradeNo
        self.usdCredited = usdCredited
        self.user = user
        self.userId = userId
    }
}

public struct AdminRechargeRecordPage: Codable {
    public let items: [AdminRechargeRecord]?
    public let pageInfo: PageInfo?


    public init(items: [AdminRechargeRecord]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminRechargeSettings: Codable {
    public let baseCurrencyCode: String?
    public let basePointsPerCny: String?
    public let currencyToCnyRates: [String: String]?


    public init(baseCurrencyCode: String? = nil, basePointsPerCny: String? = nil, currencyToCnyRates: [String: String]? = nil) {
        self.baseCurrencyCode = baseCurrencyCode
        self.basePointsPerCny = basePointsPerCny
        self.currencyToCnyRates = currencyToCnyRates
    }
}

public struct AdminRecordLogItem: Codable {
    public let attribution: UsageAttributionView?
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
    public let httpMethod: String?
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
    public let pointsPerUnit: String?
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
    public let user: String?
    public let userAgent: String?


    public init(attribution: UsageAttributionView? = nil, baseInputPrice: String? = nil, baseOutputPrice: String? = nil, cacheReadPrice: String? = nil, cacheReadTokens: String? = nil, cost: String? = nil, currency: String? = nil, errorCode: String? = nil, errorMessage: String? = nil, errorType: String? = nil, gatewayRequestId: String? = nil, group: String? = nil, httpMethod: String? = nil, httpStatus: Int? = nil, id: String? = nil, inputTokens: String? = nil, ip: String? = nil, isStream: Bool? = nil, membershipSeatAssignmentId: String? = nil, membershipSeatNo: String? = nil, membershipSubscriptionId: String? = nil, membershipSubscriptionStatus: String? = nil, model: String? = nil, multiplier: String? = nil, originalCurrencyAmount: String? = nil, originalCurrencyCode: String? = nil, outputTokens: String? = nil, path: String? = nil, points: String? = nil, pointsPerUnit: String? = nil, providerNativeModel: String? = nil, reasoningEffort: String? = nil, regionCode: String? = nil, requestedModelCatalogKey: String? = nil, status: String? = nil, time: String? = nil, tokenName: String? = nil, totalTime: String? = nil, ttft: String? = nil, type: String? = nil, unitSize: String? = nil, user: String? = nil, userAgent: String? = nil) {
        self.attribution = attribution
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
        self.httpMethod = httpMethod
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
        self.pointsPerUnit = pointsPerUnit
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
        self.user = user
        self.userAgent = userAgent
    }
}

public struct AdminRecordPage: Codable {
    public let items: [AdminRecordLogItem]?
    public let pageInfo: PageInfo?


    public init(items: [AdminRecordLogItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminRecordSummary: Codable {
    public let cacheReadTokens: String?
    public let costs: [[String: Any]]?
    public let enterpriseOrderId: String?
    public let firstRequestAt: String?
    public let inputTokens: String?
    public let lastRequestAt: String?
    public let outputTokens: String?
    public let points: String?
    public let requestCount: String?
    public let resolvedSeatRequestCount: String?
    public let seatId: String?
    public let totalTokens: String?
    public let unresolvedSeatRequestCount: String?


    public init(cacheReadTokens: String? = nil, costs: [[String: Any]]? = nil, enterpriseOrderId: String? = nil, firstRequestAt: String? = nil, inputTokens: String? = nil, lastRequestAt: String? = nil, outputTokens: String? = nil, points: String? = nil, requestCount: String? = nil, resolvedSeatRequestCount: String? = nil, seatId: String? = nil, totalTokens: String? = nil, unresolvedSeatRequestCount: String? = nil) {
        self.cacheReadTokens = cacheReadTokens
        self.costs = costs
        self.enterpriseOrderId = enterpriseOrderId
        self.firstRequestAt = firstRequestAt
        self.inputTokens = inputTokens
        self.lastRequestAt = lastRequestAt
        self.outputTokens = outputTokens
        self.points = points
        self.requestCount = requestCount
        self.resolvedSeatRequestCount = resolvedSeatRequestCount
        self.seatId = seatId
        self.totalTokens = totalTokens
        self.unresolvedSeatRequestCount = unresolvedSeatRequestCount
    }
}

public struct AdminReferralRelation: Codable {
    public let claimedAt: String?
    public let id: String?
    public let inviteCode: String?
    public let invitee: String?
    public let inviter: String?
    public let rewardStatus: String?
    public let source: String?


    public init(claimedAt: String? = nil, id: String? = nil, inviteCode: String? = nil, invitee: String? = nil, inviter: String? = nil, rewardStatus: String? = nil, source: String? = nil) {
        self.claimedAt = claimedAt
        self.id = id
        self.inviteCode = inviteCode
        self.invitee = invitee
        self.inviter = inviter
        self.rewardStatus = rewardStatus
        self.source = source
    }
}

public struct AdminReferralRelationListResponse: Codable {
    public let items: [AdminReferralRelation]?
    public let pageInfo: PageInfo?


    public init(items: [AdminReferralRelation]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminReferralStat: Codable {
    public let bonusAwarded: String?
    public let id: String?
    public let inviter: String?
    public let link: String?
    public let totalInvited: String?
    public let totalRevenue: String?


    public init(bonusAwarded: String? = nil, id: String? = nil, inviter: String? = nil, link: String? = nil, totalInvited: String? = nil, totalRevenue: String? = nil) {
        self.bonusAwarded = bonusAwarded
        self.id = id
        self.inviter = inviter
        self.link = link
        self.totalInvited = totalInvited
        self.totalRevenue = totalRevenue
    }
}

public struct AdminReferralStatListResponse: Codable {
    public let items: [AdminReferralStat]?
    public let pageInfo: PageInfo?


    public init(items: [AdminReferralStat]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminReferralStrategy: Codable {
    public let description: String?
    public let endsAt: String?
    public let id: String?
    public let maxRewardsPerInviter: String?
    public let name: String?
    public let rewardTarget: String?
    public let rewardType: String?
    public let rewardValue: String?
    public let startsAt: String?
    public let status: String?
    public let triggerEvent: String?
    public let updatedAt: String?


    public init(description: String? = nil, endsAt: String? = nil, id: String? = nil, maxRewardsPerInviter: String? = nil, name: String? = nil, rewardTarget: String? = nil, rewardType: String? = nil, rewardValue: String? = nil, startsAt: String? = nil, status: String? = nil, triggerEvent: String? = nil, updatedAt: String? = nil) {
        self.description = description
        self.endsAt = endsAt
        self.id = id
        self.maxRewardsPerInviter = maxRewardsPerInviter
        self.name = name
        self.rewardTarget = rewardTarget
        self.rewardType = rewardType
        self.rewardValue = rewardValue
        self.startsAt = startsAt
        self.status = status
        self.triggerEvent = triggerEvent
        self.updatedAt = updatedAt
    }
}

public struct AdminReferralStrategyListResponse: Codable {
    public let items: [AdminReferralStrategy]?
    public let pageInfo: PageInfo?


    public init(items: [AdminReferralStrategy]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminReferralStrategyMutationRequest: Codable {
    public let description: String?
    public let endsAt: String?
    public let maxRewardsPerInviter: Int?
    public let name: String?
    public let rewardTarget: String?
    public let rewardType: String?
    public let rewardValue: String?
    public let startsAt: String?
    public let status: String?
    public let triggerEvent: String?


    public init(description: String? = nil, endsAt: String? = nil, maxRewardsPerInviter: Int? = nil, name: String? = nil, rewardTarget: String? = nil, rewardType: String? = nil, rewardValue: String? = nil, startsAt: String? = nil, status: String? = nil, triggerEvent: String? = nil) {
        self.description = description
        self.endsAt = endsAt
        self.maxRewardsPerInviter = maxRewardsPerInviter
        self.name = name
        self.rewardTarget = rewardTarget
        self.rewardType = rewardType
        self.rewardValue = rewardValue
        self.startsAt = startsAt
        self.status = status
        self.triggerEvent = triggerEvent
    }
}

public struct AdminRegistryDiscoverResponse: Codable {
    public let serviceName: String?
    public let targets: [[String: Any]]?


    public init(serviceName: String? = nil, targets: [[String: Any]]? = nil) {
        self.serviceName = serviceName
        self.targets = targets
    }
}

public struct AdminRegistryInstancePage: Codable {
    public let items: [AdminRegistryInstanceItem]?
    public let pageInfo: PageInfo?


    public init(items: [AdminRegistryInstanceItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminRegistryRegisterRequest: Codable {
    public let endpoint: String?
    public let instanceId: String?
    public let leaseTtlSeconds: Int?
    public let metadata: [String: String]?
    public let priority: Int?
    public let region: String?
    public let serviceName: String?
    public let version: String?
    public let weight: Int?
    public let zone: String?


    public init(endpoint: String? = nil, instanceId: String? = nil, leaseTtlSeconds: Int? = nil, metadata: [String: String]? = nil, priority: Int? = nil, region: String? = nil, serviceName: String? = nil, version: String? = nil, weight: Int? = nil, zone: String? = nil) {
        self.endpoint = endpoint
        self.instanceId = instanceId
        self.leaseTtlSeconds = leaseTtlSeconds
        self.metadata = metadata
        self.priority = priority
        self.region = region
        self.serviceName = serviceName
        self.version = version
        self.weight = weight
        self.zone = zone
    }
}

public struct AdminRegistryRegistration: Codable {
    public let endpoint: String?
    public let expiresAtMs: Int?
    public let instanceId: String?
    public let leaseId: String?


    public init(endpoint: String? = nil, expiresAtMs: Int? = nil, instanceId: String? = nil, leaseId: String? = nil) {
        self.endpoint = endpoint
        self.expiresAtMs = expiresAtMs
        self.instanceId = instanceId
        self.leaseId = leaseId
    }
}

public struct AdminRegistryRenewRequest: Codable {
    public let leaseTtlSeconds: Int?


    public init(leaseTtlSeconds: Int? = nil) {
        self.leaseTtlSeconds = leaseTtlSeconds
    }
}

public struct AdminRegistryServicesResponse: Codable {
    public let services: [String]?


    public init(services: [String]? = nil) {
        self.services = services
    }
}

public struct AdminRuntimeRegionSettingsResponse: Codable {
    public let currentRegionCode: String?
    public let currentRegionName: String?
    public let remark: String?


    public init(currentRegionCode: String? = nil, currentRegionName: String? = nil, remark: String? = nil) {
        self.currentRegionCode = currentRegionCode
        self.currentRegionName = currentRegionName
        self.remark = remark
    }
}

public struct AdminRuntimeRegionSettingsUpdateRequest: Codable {
    public let currentRegionCode: String?
    public let currentRegionName: String?
    public let remark: String?


    public init(currentRegionCode: String? = nil, currentRegionName: String? = nil, remark: String? = nil) {
        self.currentRegionCode = currentRegionCode
        self.currentRegionName = currentRegionName
        self.remark = remark
    }
}

public struct AdminServiceNodeCreateRequest: Codable {
    public let baseUrl: String?
    public let deploymentProfile: String?
    public let domain: String?
    public let domains: [String]?
    public let ip: String?
    public let name: String?
    public let remark: String?
    public let status: String?


    public init(baseUrl: String? = nil, deploymentProfile: String? = nil, domain: String? = nil, domains: [String]? = nil, ip: String? = nil, name: String? = nil, remark: String? = nil, status: String? = nil) {
        self.baseUrl = baseUrl
        self.deploymentProfile = deploymentProfile
        self.domain = domain
        self.domains = domains
        self.ip = ip
        self.name = name
        self.remark = remark
        self.status = status
    }
}

public struct AdminServiceNodeItem: Codable {
    public let baseUrl: String?
    public let deploymentProfile: String?
    public let domain: String?
    public let domains: [String]?
    public let healthStatus: String?
    public let id: String?
    public let ip: String?
    public let name: String?
    public let remark: String?
    public let status: String?
    public let updatedAt: String?


    public init(baseUrl: String? = nil, deploymentProfile: String? = nil, domain: String? = nil, domains: [String]? = nil, healthStatus: String? = nil, id: String? = nil, ip: String? = nil, name: String? = nil, remark: String? = nil, status: String? = nil, updatedAt: String? = nil) {
        self.baseUrl = baseUrl
        self.deploymentProfile = deploymentProfile
        self.domain = domain
        self.domains = domains
        self.healthStatus = healthStatus
        self.id = id
        self.ip = ip
        self.name = name
        self.remark = remark
        self.status = status
        self.updatedAt = updatedAt
    }
}

public struct AdminServiceNodePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminServiceNodeStatusUpdateRequest: Codable {
    public let status: String?


    public init(status: String? = nil) {
        self.status = status
    }
}

public struct AdminServiceNodeUpdateRequest: Codable {
    public let baseUrl: String?
    public let deploymentProfile: String?
    public let domain: String?
    public let domains: [String]?
    public let ip: String?
    public let name: String?
    public let remark: String?


    public init(baseUrl: String? = nil, deploymentProfile: String? = nil, domain: String? = nil, domains: [String]? = nil, ip: String? = nil, name: String? = nil, remark: String? = nil) {
        self.baseUrl = baseUrl
        self.deploymentProfile = deploymentProfile
        self.domain = domain
        self.domains = domains
        self.ip = ip
        self.name = name
        self.remark = remark
    }
}

public struct AdminSiteSettingsResponse: Codable {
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


    public init(accentColor: String? = nil, adminModules: [String: Any]? = nil, brandColor: String? = nil, communityGroupQrCode: MediaResource? = nil, communityGroupQrCodeEnabled: Bool? = nil, customCss: String? = nil, description: String? = nil, descriptionI18n: [String: String]? = nil, docsUrl: String? = nil, douyinQrCode: MediaResource? = nil, douyinQrCodeEnabled: Bool? = nil, downloads: [String: String]? = nil, favicon: MediaResource? = nil, footerBrandEnabled: Bool? = nil, footerCompanyLinksEnabled: Bool? = nil, footerCopyright: String? = nil, footerCopyrightI18n: [String: String]? = nil, footerLegalEnabled: Bool? = nil, footerNewsletterEnabled: Bool? = nil, footerProductLinksEnabled: Bool? = nil, footerQrCodesEnabled: Bool? = nil, footerResourceLinksEnabled: Bool? = nil, footerSocialBilibiliEnabled: Bool? = nil, footerSocialBilibiliUrl: String? = nil, footerSocialDiscordEnabled: Bool? = nil, footerSocialDiscordUrl: String? = nil, footerSocialDouyinEnabled: Bool? = nil, footerSocialDouyinUrl: String? = nil, footerSocialEmailEnabled: Bool? = nil, footerSocialEmailUrl: String? = nil, footerSocialEnabled: Bool? = nil, footerSocialGithubEnabled: Bool? = nil, footerSocialGithubUrl: String? = nil, footerSocialLinkedinEnabled: Bool? = nil, footerSocialLinkedinUrl: String? = nil, footerSocialTelegramEnabled: Bool? = nil, footerSocialTelegramUrl: String? = nil, footerSocialTwitterEnabled: Bool? = nil, footerSocialTwitterUrl: String? = nil, footerSocialWeiboEnabled: Bool? = nil, footerSocialWeiboUrl: String? = nil, footerSocialXiaohongshuEnabled: Bool? = nil, footerSocialXiaohongshuUrl: String? = nil, footerSocialYoutubeEnabled: Bool? = nil, footerSocialYoutubeUrl: String? = nil, footerSocialZhihuEnabled: Bool? = nil, footerSocialZhihuUrl: String? = nil, homepage: [String: String]? = nil, icon: MediaResource? = nil, icpRecordNumber: String? = nil, icpRecordUrl: String? = nil, logo: MediaResource? = nil, officialAccountQrCode: MediaResource? = nil, officialAccountQrCodeEnabled: Bool? = nil, policeRecordNumber: String? = nil, policeRecordUrl: String? = nil, privacyUrl: String? = nil, seoDescription: String? = nil, seoDescriptionI18n: [String: String]? = nil, seoTitle: String? = nil, seoTitleI18n: [String: String]? = nil, shortName: String? = nil, shortNameI18n: [String: String]? = nil, siteName: String? = nil, siteNameI18n: [String: String]? = nil, supportUrl: String? = nil, termsUrl: String? = nil, videoChannelQrCode: MediaResource? = nil, videoChannelQrCodeEnabled: Bool? = nil) {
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

public struct AdminSiteSettingsUpdateRequest: Codable {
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


    public init(accentColor: String? = nil, adminModules: [String: Any]? = nil, brandColor: String? = nil, communityGroupQrCode: MediaResource? = nil, communityGroupQrCodeEnabled: Bool? = nil, customCss: String? = nil, description: String? = nil, descriptionI18n: [String: String]? = nil, docsUrl: String? = nil, douyinQrCode: MediaResource? = nil, douyinQrCodeEnabled: Bool? = nil, downloads: [String: String]? = nil, favicon: MediaResource? = nil, footerBrandEnabled: Bool? = nil, footerCompanyLinksEnabled: Bool? = nil, footerCopyright: String? = nil, footerCopyrightI18n: [String: String]? = nil, footerLegalEnabled: Bool? = nil, footerNewsletterEnabled: Bool? = nil, footerProductLinksEnabled: Bool? = nil, footerQrCodesEnabled: Bool? = nil, footerResourceLinksEnabled: Bool? = nil, footerSocialBilibiliEnabled: Bool? = nil, footerSocialBilibiliUrl: String? = nil, footerSocialDiscordEnabled: Bool? = nil, footerSocialDiscordUrl: String? = nil, footerSocialDouyinEnabled: Bool? = nil, footerSocialDouyinUrl: String? = nil, footerSocialEmailEnabled: Bool? = nil, footerSocialEmailUrl: String? = nil, footerSocialEnabled: Bool? = nil, footerSocialGithubEnabled: Bool? = nil, footerSocialGithubUrl: String? = nil, footerSocialLinkedinEnabled: Bool? = nil, footerSocialLinkedinUrl: String? = nil, footerSocialTelegramEnabled: Bool? = nil, footerSocialTelegramUrl: String? = nil, footerSocialTwitterEnabled: Bool? = nil, footerSocialTwitterUrl: String? = nil, footerSocialWeiboEnabled: Bool? = nil, footerSocialWeiboUrl: String? = nil, footerSocialXiaohongshuEnabled: Bool? = nil, footerSocialXiaohongshuUrl: String? = nil, footerSocialYoutubeEnabled: Bool? = nil, footerSocialYoutubeUrl: String? = nil, footerSocialZhihuEnabled: Bool? = nil, footerSocialZhihuUrl: String? = nil, homepage: [String: String]? = nil, icon: MediaResource? = nil, icpRecordNumber: String? = nil, icpRecordUrl: String? = nil, logo: MediaResource? = nil, officialAccountQrCode: MediaResource? = nil, officialAccountQrCodeEnabled: Bool? = nil, policeRecordNumber: String? = nil, policeRecordUrl: String? = nil, privacyUrl: String? = nil, seoDescription: String? = nil, seoDescriptionI18n: [String: String]? = nil, seoTitle: String? = nil, seoTitleI18n: [String: String]? = nil, shortName: String? = nil, shortNameI18n: [String: String]? = nil, siteName: String? = nil, siteNameI18n: [String: String]? = nil, supportUrl: String? = nil, termsUrl: String? = nil, videoChannelQrCode: MediaResource? = nil, videoChannelQrCodeEnabled: Bool? = nil) {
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

public struct AdminStorageDefaultBucket: Codable {
    public let bucketId: String?
    public let bucketName: String?
    public let id: String?
    public let logicalScope: String?
    public let providerCode: String?
    public let providerId: String?
    public let providerType: String?
    public let reason: String?
    public let region: String?
    public let status: String?
    public let updatedAt: String?


    public init(bucketId: String? = nil, bucketName: String? = nil, id: String? = nil, logicalScope: String? = nil, providerCode: String? = nil, providerId: String? = nil, providerType: String? = nil, reason: String? = nil, region: String? = nil, status: String? = nil, updatedAt: String? = nil) {
        self.bucketId = bucketId
        self.bucketName = bucketName
        self.id = id
        self.logicalScope = logicalScope
        self.providerCode = providerCode
        self.providerId = providerId
        self.providerType = providerType
        self.reason = reason
        self.region = region
        self.status = status
        self.updatedAt = updatedAt
    }
}

public struct AdminStorageDefaultBucketListResponse: Codable {
    public let items: [AdminStorageDefaultBucket]?
    public let pageInfo: PageInfo?


    public init(items: [AdminStorageDefaultBucket]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminStorageDefaultBucketUpdateRequest: Codable {
    public let bucketId: String?
    public let reason: String?


    public init(bucketId: String? = nil, reason: String? = nil) {
        self.bucketId = bucketId
        self.reason = reason
    }
}

public struct AdminStorageGarbageCollectionCreateRequest: Codable {
    public let criteria: [String: String]?
    public let dryRun: Bool?
    public let dryRunSample: String?
    public let jobType: String?
    public let retentionWindow: String?
    public let target: String?


    public init(criteria: [String: String]? = nil, dryRun: Bool? = nil, dryRunSample: String? = nil, jobType: String? = nil, retentionWindow: String? = nil, target: String? = nil) {
        self.criteria = criteria
        self.dryRun = dryRun
        self.dryRunSample = dryRunSample
        self.jobType = jobType
        self.retentionWindow = retentionWindow
        self.target = target
    }
}

public struct AdminStorageGarbageCollectionJob: Codable {
    public let candidateCount: String?
    public let completedAt: String?
    public let createdAt: String?
    public let dryRun: Bool?
    public let id: String?
    public let jobId: String?
    public let jobType: String?
    public let retention: String?
    public let status: String?
    public let target: String?


    public init(candidateCount: String? = nil, completedAt: String? = nil, createdAt: String? = nil, dryRun: Bool? = nil, id: String? = nil, jobId: String? = nil, jobType: String? = nil, retention: String? = nil, status: String? = nil, target: String? = nil) {
        self.candidateCount = candidateCount
        self.completedAt = completedAt
        self.createdAt = createdAt
        self.dryRun = dryRun
        self.id = id
        self.jobId = jobId
        self.jobType = jobType
        self.retention = retention
        self.status = status
        self.target = target
    }
}

public struct AdminStorageGarbageCollectionJobListResponse: Codable {
    public let items: [AdminStorageGarbageCollectionJob]?
    public let pageInfo: PageInfo?


    public init(items: [AdminStorageGarbageCollectionJob]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminStorageQuotaCreateRequest: Codable {
    public let enforcement: String?
    public let quotaLimitBytes: String?
    public let scopeId: String?
    public let scopeType: String?
    public let singleFileLimitBytes: String?


    public init(enforcement: String? = nil, quotaLimitBytes: String? = nil, scopeId: String? = nil, scopeType: String? = nil, singleFileLimitBytes: String? = nil) {
        self.enforcement = enforcement
        self.quotaLimitBytes = quotaLimitBytes
        self.scopeId = scopeId
        self.scopeType = scopeType
        self.singleFileLimitBytes = singleFileLimitBytes
    }
}

public struct AdminStorageQuotaPolicy: Codable {
    public let createdAt: String?
    public let enforcement: String?
    public let id: String?
    public let quotaLimitBytes: String?
    public let scopeId: String?
    public let scopeType: String?
    public let singleFileLimitBytes: String?
    public let status: String?
    public let updatedAt: String?
    public let usedBytes: String?


    public init(createdAt: String? = nil, enforcement: String? = nil, id: String? = nil, quotaLimitBytes: String? = nil, scopeId: String? = nil, scopeType: String? = nil, singleFileLimitBytes: String? = nil, status: String? = nil, updatedAt: String? = nil, usedBytes: String? = nil) {
        self.createdAt = createdAt
        self.enforcement = enforcement
        self.id = id
        self.quotaLimitBytes = quotaLimitBytes
        self.scopeId = scopeId
        self.scopeType = scopeType
        self.singleFileLimitBytes = singleFileLimitBytes
        self.status = status
        self.updatedAt = updatedAt
        self.usedBytes = usedBytes
    }
}

public struct AdminStorageQuotaPolicyListResponse: Codable {
    public let items: [AdminStorageQuotaPolicy]?
    public let pageInfo: PageInfo?


    public init(items: [AdminStorageQuotaPolicy]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminStorageReconciliationCreateRequest: Codable {
    public let bucketId: String?
    public let dryRun: Bool?
    public let providerId: String?
    public let reason: String?
    public let runType: String?


    public init(bucketId: String? = nil, dryRun: Bool? = nil, providerId: String? = nil, reason: String? = nil, runType: String? = nil) {
        self.bucketId = bucketId
        self.dryRun = dryRun
        self.providerId = providerId
        self.reason = reason
        self.runType = runType
    }
}

public struct AdminStorageReconciliationRun: Codable {
    public let bucketId: String?
    public let bucketName: String?
    public let completedAt: String?
    public let dryRun: Bool?
    public let id: String?
    public let issueCount: String?
    public let issues: String?
    public let providerCode: String?
    public let providerId: String?
    public let runId: String?
    public let runType: String?
    public let scope: String?
    public let startedAt: String?
    public let status: String?


    public init(bucketId: String? = nil, bucketName: String? = nil, completedAt: String? = nil, dryRun: Bool? = nil, id: String? = nil, issueCount: String? = nil, issues: String? = nil, providerCode: String? = nil, providerId: String? = nil, runId: String? = nil, runType: String? = nil, scope: String? = nil, startedAt: String? = nil, status: String? = nil) {
        self.bucketId = bucketId
        self.bucketName = bucketName
        self.completedAt = completedAt
        self.dryRun = dryRun
        self.id = id
        self.issueCount = issueCount
        self.issues = issues
        self.providerCode = providerCode
        self.providerId = providerId
        self.runId = runId
        self.runType = runType
        self.scope = scope
        self.startedAt = startedAt
        self.status = status
    }
}

public struct AdminStorageReconciliationRunListResponse: Codable {
    public let items: [AdminStorageReconciliationRun]?
    public let pageInfo: PageInfo?


    public init(items: [AdminStorageReconciliationRun]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminStorageUsage: Codable {
    public let fileCount: String?
    public let id: String?
    public let reservedBytes: String?
    public let scope: String?
    public let scopeId: String?
    public let scopeType: String?
    public let snapshotAt: String?
    public let usedBytes: String?


    public init(fileCount: String? = nil, id: String? = nil, reservedBytes: String? = nil, scope: String? = nil, scopeId: String? = nil, scopeType: String? = nil, snapshotAt: String? = nil, usedBytes: String? = nil) {
        self.fileCount = fileCount
        self.id = id
        self.reservedBytes = reservedBytes
        self.scope = scope
        self.scopeId = scopeId
        self.scopeType = scopeType
        self.snapshotAt = snapshotAt
        self.usedBytes = usedBytes
    }
}

public struct AdminStorageUsageListResponse: Codable {
    public let items: [AdminStorageUsage]?
    public let pageInfo: PageInfo?


    public init(items: [AdminStorageUsage]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AdminTokenLimitCreateRequest: Codable {
    public let burst: Double?
    public let keyPrefix: String?
    public let rpd: Double?
    public let rps: Double?
    public let user: String?


    public init(burst: Double? = nil, keyPrefix: String? = nil, rpd: Double? = nil, rps: Double? = nil, user: String? = nil) {
        self.burst = burst
        self.keyPrefix = keyPrefix
        self.rpd = rpd
        self.rps = rps
        self.user = user
    }
}

public struct AiCollection: Codable {
    public let capabilityCounts: AiCollectionCapabilityCounts?
    public let categoryId: String?
    public let categoryName: String?
    public let collectionKey: String?
    public let collectionKind: String?
    public let coverRef: String?
    public let createdAt: String?
    public let createdBy: String?
    public let description: String?
    public let featured: Bool?
    public let iconRef: String?
    public let id: String?
    public let itemCount: String?
    public let items: [AiCollectionItem]?
    public let latestReleaseNo: Int?
    public let name: String?
    public let ownerUserId: String?
    public let publishStatus: String?
    public let publishedAt: String?
    public let screenshotRefs: [String]?
    public let sortOrder: Int?
    public let status: String?
    public let summary: String?
    public let tags: [String]?
    public let updatedAt: String?
    public let updatedBy: String?
    public let visibility: String?


    public init(capabilityCounts: AiCollectionCapabilityCounts? = nil, categoryId: String? = nil, categoryName: String? = nil, collectionKey: String? = nil, collectionKind: String? = nil, coverRef: String? = nil, createdAt: String? = nil, createdBy: String? = nil, description: String? = nil, featured: Bool? = nil, iconRef: String? = nil, id: String? = nil, itemCount: String? = nil, items: [AiCollectionItem]? = nil, latestReleaseNo: Int? = nil, name: String? = nil, ownerUserId: String? = nil, publishStatus: String? = nil, publishedAt: String? = nil, screenshotRefs: [String]? = nil, sortOrder: Int? = nil, status: String? = nil, summary: String? = nil, tags: [String]? = nil, updatedAt: String? = nil, updatedBy: String? = nil, visibility: String? = nil) {
        self.capabilityCounts = capabilityCounts
        self.categoryId = categoryId
        self.categoryName = categoryName
        self.collectionKey = collectionKey
        self.collectionKind = collectionKind
        self.coverRef = coverRef
        self.createdAt = createdAt
        self.createdBy = createdBy
        self.description = description
        self.featured = featured
        self.iconRef = iconRef
        self.id = id
        self.itemCount = itemCount
        self.items = items
        self.latestReleaseNo = latestReleaseNo
        self.name = name
        self.ownerUserId = ownerUserId
        self.publishStatus = publishStatus
        self.publishedAt = publishedAt
        self.screenshotRefs = screenshotRefs
        self.sortOrder = sortOrder
        self.status = status
        self.summary = summary
        self.tags = tags
        self.updatedAt = updatedAt
        self.updatedBy = updatedBy
        self.visibility = visibility
    }
}

public struct AiCollectionCapabilityCounts: Codable {
    public let agent: String?
    public let mcp: String?
    public let plugin: String?
    public let skill: String?


    public init(agent: String? = nil, mcp: String? = nil, plugin: String? = nil, skill: String? = nil) {
        self.agent = agent
        self.mcp = mcp
        self.plugin = plugin
        self.skill = skill
    }
}

public struct AiCollectionCategory: Codable {
    public let categoryCode: String?
    public let collectionCount: String?
    public let collectionKind: String?
    public let createdAt: String?
    public let description: String?
    public let iconRef: String?
    public let id: String?
    public let isSystem: Bool?
    public let name: String?
    public let parentId: String?
    public let sortOrder: Int?
    public let status: String?
    public let updatedAt: String?


    public init(categoryCode: String? = nil, collectionCount: String? = nil, collectionKind: String? = nil, createdAt: String? = nil, description: String? = nil, iconRef: String? = nil, id: String? = nil, isSystem: Bool? = nil, name: String? = nil, parentId: String? = nil, sortOrder: Int? = nil, status: String? = nil, updatedAt: String? = nil) {
        self.categoryCode = categoryCode
        self.collectionCount = collectionCount
        self.collectionKind = collectionKind
        self.createdAt = createdAt
        self.description = description
        self.iconRef = iconRef
        self.id = id
        self.isSystem = isSystem
        self.name = name
        self.parentId = parentId
        self.sortOrder = sortOrder
        self.status = status
        self.updatedAt = updatedAt
    }
}

public struct AiCollectionCategoryCreateRequest: Codable {
    public let categoryCode: String?
    public let collectionKind: String?
    public let description: String?
    public let iconRef: String?
    public let name: String?
    public let parentId: String?
    public let sortOrder: Int?
    public let status: String?


    public init(categoryCode: String? = nil, collectionKind: String? = nil, description: String? = nil, iconRef: String? = nil, name: String? = nil, parentId: String? = nil, sortOrder: Int? = nil, status: String? = nil) {
        self.categoryCode = categoryCode
        self.collectionKind = collectionKind
        self.description = description
        self.iconRef = iconRef
        self.name = name
        self.parentId = parentId
        self.sortOrder = sortOrder
        self.status = status
    }
}

public struct AiCollectionCategoryItemResponse: Codable {
    public let item: AiCollectionCategory?


    public init(item: AiCollectionCategory? = nil) {
        self.item = item
    }
}

public struct AiCollectionCategoryPage: Codable {
    public let items: [AiCollectionCategory]?
    public let pageInfo: PageInfo?


    public init(items: [AiCollectionCategory]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AiCollectionCategoryUpdateRequest: Codable {
    public let description: String?
    public let iconRef: String?
    public let name: String?
    public let parentId: String?
    public let sortOrder: Int?
    public let status: String?


    public init(description: String? = nil, iconRef: String? = nil, name: String? = nil, parentId: String? = nil, sortOrder: Int? = nil, status: String? = nil) {
        self.description = description
        self.iconRef = iconRef
        self.name = name
        self.parentId = parentId
        self.sortOrder = sortOrder
        self.status = status
    }
}

public struct AiCollectionCreateRequest: Codable {
    public let categoryId: String?
    public let collectionKey: String?
    public let collectionKind: String?
    public let coverRef: String?
    public let description: String?
    public let featured: Bool?
    public let iconRef: String?
    public let items: [AiCollectionItemInput]?
    public let name: String?
    public let screenshotRefs: [String]?
    public let sortOrder: Int?
    public let summary: String?
    public let tags: [String]?
    public let visibility: String?


    public init(categoryId: String? = nil, collectionKey: String? = nil, collectionKind: String? = nil, coverRef: String? = nil, description: String? = nil, featured: Bool? = nil, iconRef: String? = nil, items: [AiCollectionItemInput]? = nil, name: String? = nil, screenshotRefs: [String]? = nil, sortOrder: Int? = nil, summary: String? = nil, tags: [String]? = nil, visibility: String? = nil) {
        self.categoryId = categoryId
        self.collectionKey = collectionKey
        self.collectionKind = collectionKind
        self.coverRef = coverRef
        self.description = description
        self.featured = featured
        self.iconRef = iconRef
        self.items = items
        self.name = name
        self.screenshotRefs = screenshotRefs
        self.sortOrder = sortOrder
        self.summary = summary
        self.tags = tags
        self.visibility = visibility
    }
}

public struct AiCollectionItem: Codable {
    public let capabilityIconRef: String?
    public let capabilityKey: String?
    public let capabilityName: String?
    public let capabilityType: String?
    public let capabilityVersion: String?
    public let collectionId: String?
    public let config: [String: String]?
    public let createdAt: String?
    public let enabled: Bool?
    public let id: String?
    public let sortOrder: Int?
    public let updatedAt: String?


    public init(capabilityIconRef: String? = nil, capabilityKey: String? = nil, capabilityName: String? = nil, capabilityType: String? = nil, capabilityVersion: String? = nil, collectionId: String? = nil, config: [String: String]? = nil, createdAt: String? = nil, enabled: Bool? = nil, id: String? = nil, sortOrder: Int? = nil, updatedAt: String? = nil) {
        self.capabilityIconRef = capabilityIconRef
        self.capabilityKey = capabilityKey
        self.capabilityName = capabilityName
        self.capabilityType = capabilityType
        self.capabilityVersion = capabilityVersion
        self.collectionId = collectionId
        self.config = config
        self.createdAt = createdAt
        self.enabled = enabled
        self.id = id
        self.sortOrder = sortOrder
        self.updatedAt = updatedAt
    }
}

public struct AiCollectionItemInput: Codable {
    public let capabilityIconRef: String?
    public let capabilityKey: String?
    public let capabilityName: String?
    public let capabilityType: String?
    public let capabilityVersion: String?
    public let config: [String: String]?
    public let enabled: Bool?
    public let sortOrder: Int?


    public init(capabilityIconRef: String? = nil, capabilityKey: String? = nil, capabilityName: String? = nil, capabilityType: String? = nil, capabilityVersion: String? = nil, config: [String: String]? = nil, enabled: Bool? = nil, sortOrder: Int? = nil) {
        self.capabilityIconRef = capabilityIconRef
        self.capabilityKey = capabilityKey
        self.capabilityName = capabilityName
        self.capabilityType = capabilityType
        self.capabilityVersion = capabilityVersion
        self.config = config
        self.enabled = enabled
        self.sortOrder = sortOrder
    }
}

public struct AiCollectionItemResponse: Codable {
    public let item: AiCollection?


    public init(item: AiCollection? = nil) {
        self.item = item
    }
}

public struct AiCollectionItemsReplaceRequest: Codable {
    public let items: [AiCollectionItemInput]?


    public init(items: [AiCollectionItemInput]? = nil) {
        self.items = items
    }
}

public struct AiCollectionPage: Codable {
    public let items: [AiCollection]?
    public let pageInfo: PageInfo?


    public init(items: [AiCollection]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AiCollectionRelease: Codable {
    public let createdAt: String?
    public let id: String?
    public let itemCount: String?
    public let name: String?
    public let notes: String?
    public let publishedAt: String?
    public let publishedBy: String?
    public let releaseNo: Int?
    public let releaseStatus: String?


    public init(createdAt: String? = nil, id: String? = nil, itemCount: String? = nil, name: String? = nil, notes: String? = nil, publishedAt: String? = nil, publishedBy: String? = nil, releaseNo: Int? = nil, releaseStatus: String? = nil) {
        self.createdAt = createdAt
        self.id = id
        self.itemCount = itemCount
        self.name = name
        self.notes = notes
        self.publishedAt = publishedAt
        self.publishedBy = publishedBy
        self.releaseNo = releaseNo
        self.releaseStatus = releaseStatus
    }
}

public struct AiCollectionReleasePage: Codable {
    public let items: [AiCollectionRelease]?
    public let pageInfo: PageInfo?


    public init(items: [AiCollectionRelease]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct AiCollectionStatusUpdateRequest: Codable {
    public let notes: String?
    public let publishStatus: String?


    public init(notes: String? = nil, publishStatus: String? = nil) {
        self.notes = notes
        self.publishStatus = publishStatus
    }
}

public struct AiCollectionUpdateRequest: Codable {
    public let categoryId: String?
    public let coverRef: String?
    public let description: String?
    public let featured: Bool?
    public let iconRef: String?
    public let name: String?
    public let screenshotRefs: [String]?
    public let sortOrder: Int?
    public let status: String?
    public let summary: String?
    public let tags: [String]?
    public let visibility: String?


    public init(categoryId: String? = nil, coverRef: String? = nil, description: String? = nil, featured: Bool? = nil, iconRef: String? = nil, name: String? = nil, screenshotRefs: [String]? = nil, sortOrder: Int? = nil, status: String? = nil, summary: String? = nil, tags: [String]? = nil, visibility: String? = nil) {
        self.categoryId = categoryId
        self.coverRef = coverRef
        self.description = description
        self.featured = featured
        self.iconRef = iconRef
        self.name = name
        self.screenshotRefs = screenshotRefs
        self.sortOrder = sortOrder
        self.status = status
        self.summary = summary
        self.tags = tags
        self.visibility = visibility
    }
}

public struct AnalyticsAdminOverviewRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct AppSettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct AppSettingsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct AuthSettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct AuthSettingsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CacheInstancesRefreshResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CacheNamespaceKeyPage: Codable {
    public let instanceName: String?
    public let items: [[String: String]]?
    public let namespace: String?
    public let pageInfo: PageInfo?
    public let returnedItems: String?
    public let scanComplete: Bool?
    public let scannedItems: String?


    public init(instanceName: String? = nil, items: [[String: String]]? = nil, namespace: String? = nil, pageInfo: PageInfo? = nil, returnedItems: String? = nil, scanComplete: Bool? = nil, scannedItems: String? = nil) {
        self.instanceName = instanceName
        self.items = items
        self.namespace = namespace
        self.pageInfo = pageInfo
        self.returnedItems = returnedItems
        self.scanComplete = scanComplete
        self.scannedItems = scannedItems
    }
}

public struct CacheNamespacesKeysListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CacheNamespacesRefreshResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CacheOperationOutcome: Codable {
    public let cacheKey: String?
    public let deletedEntries: String?
    public let instanceName: String?
    public let namespace: String?
    public let operation: String?
    public let refreshedEntries: String?
    public let status: String?


    public init(cacheKey: String? = nil, deletedEntries: String? = nil, instanceName: String? = nil, namespace: String? = nil, operation: String? = nil, refreshedEntries: String? = nil, status: String? = nil) {
        self.cacheKey = cacheKey
        self.deletedEntries = deletedEntries
        self.instanceName = instanceName
        self.namespace = namespace
        self.operation = operation
        self.refreshedEntries = refreshedEntries
        self.status = status
    }
}

public struct CacheOverview: Codable {
    public let instances: [[String: String]]?
    public let namespacePolicies: [[String: String]]?
    public let summary: [String: String]?


    public init(instances: [[String: String]]? = nil, namespacePolicies: [[String: String]]? = nil, summary: [String: String]? = nil) {
        self.instances = instances
        self.namespacePolicies = namespacePolicies
        self.summary = summary
    }
}

public struct CacheOverviewRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CacheRefreshResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ChainPolicyInput: Codable {
    public let concurrency: [String: Any]?
    public let ipAccess: [String: Any]?
    public let policyName: String?
    public let stages: [String: Any]?


    public init(concurrency: [String: Any]? = nil, ipAccess: [String: Any]? = nil, policyName: String? = nil, stages: [String: Any]? = nil) {
        self.concurrency = concurrency
        self.ipAccess = ipAccess
        self.policyName = policyName
        self.stages = stages
    }
}

public struct ChainPolicyResult: Codable {
    public let item: [String: Any]?


    public init(item: [String: Any]? = nil) {
        self.item = item
    }
}

public struct ChainsPolicyApiKeyRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ChainsPolicyRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ChainsPolicyUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionCategoriesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionCategoriesDefaultsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionCategoriesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionCategoriesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsItemsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsReleasesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsStatusUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CollectionsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct CreateUpstreamAccountCredentialRequest: Codable {
    public let credentialName: String?
    public let expiresAt: String?
    public let priority: Int?
    public let secret: String?


    public init(credentialName: String? = nil, expiresAt: String? = nil, priority: Int? = nil, secret: String? = nil) {
        self.credentialName = credentialName
        self.expiresAt = expiresAt
        self.priority = priority
        self.secret = secret
    }
}

public struct CreateUpstreamAccountGroupRequest: Codable {
    public let billingSchedule: UpstreamAccountGroupBillingSchedule?
    public let description: String?
    public let environment: Int?
    public let fallbackMode: String?
    public let groupCode: String?
    public let groupName: String?
    public let groupType: String?
    public let modalities: [String]?
    public let modelBlacklist: [[String: Any]]?
    public let modelWhitelist: [[String: Any]]?
    public let priority: Int?
    public let routingStrategy: String?
    public let saleMultiplier: String?
    public let status: Int?
    public let supportedModels: [[String: Any]]?
    public let supportedVendors: [String]?
    public let tags: [String]?


    public init(billingSchedule: UpstreamAccountGroupBillingSchedule? = nil, description: String? = nil, environment: Int? = nil, fallbackMode: String? = nil, groupCode: String? = nil, groupName: String? = nil, groupType: String? = nil, modalities: [String]? = nil, modelBlacklist: [[String: Any]]? = nil, modelWhitelist: [[String: Any]]? = nil, priority: Int? = nil, routingStrategy: String? = nil, saleMultiplier: String? = nil, status: Int? = nil, supportedModels: [[String: Any]]? = nil, supportedVendors: [String]? = nil, tags: [String]? = nil) {
        self.billingSchedule = billingSchedule
        self.description = description
        self.environment = environment
        self.fallbackMode = fallbackMode
        self.groupCode = groupCode
        self.groupName = groupName
        self.groupType = groupType
        self.modalities = modalities
        self.modelBlacklist = modelBlacklist
        self.modelWhitelist = modelWhitelist
        self.priority = priority
        self.routingStrategy = routingStrategy
        self.saleMultiplier = saleMultiplier
        self.status = status
        self.supportedModels = supportedModels
        self.supportedVendors = supportedVendors
        self.tags = tags
    }
}

public struct CreateUpstreamAccountGroupTagRequest: Codable {
    public let colorToken: String?
    public let labelI18n: [String: String]?
    public let sortOrder: Int?
    public let status: Int?
    public let tagCode: String?


    public init(colorToken: String? = nil, labelI18n: [String: String]? = nil, sortOrder: Int? = nil, status: Int? = nil, tagCode: String? = nil) {
        self.colorToken = colorToken
        self.labelI18n = labelI18n
        self.sortOrder = sortOrder
        self.status = status
        self.tagCode = tagCode
    }
}

public struct CreateUpstreamAccountMembershipInput: Codable {
    public let enabled: Bool?
    public let groupId: String?
    public let priority: Int?
    public let routingWeight: Int?
    public let supportedModels: [UpstreamAccountGroupModelListEntry]?


    public init(enabled: Bool? = nil, groupId: String? = nil, priority: Int? = nil, routingWeight: Int? = nil, supportedModels: [UpstreamAccountGroupModelListEntry]? = nil) {
        self.enabled = enabled
        self.groupId = groupId
        self.priority = priority
        self.routingWeight = routingWeight
        self.supportedModels = supportedModels
    }
}

public struct CreateUpstreamAccountRequest: Codable {
    public let accountCode: String?
    public let accountName: String?
    public let accountType: String?
    public let apiKey: String?
    public let authMethodCode: String?
    public let contractCostMultiplier: String?
    public let defaultBaseUrl: String?
    public let environment: Int?
    public let externalAccountId: String?
    public let memberships: [CreateUpstreamAccountMembershipInput]?
    public let mockEnabled: Bool?
    public let preferredEndpointId: String?
    public let protocols: [LlmProtocolConfig]?
    public let quotaLimit: String?
    public let regionCode: String?
    public let rpmLimit: String?
    public let status: Int?
    public let supplierId: String?
    public let timeoutMs: Int?
    public let upstreamBalanceCurrency: String?


    public init(accountCode: String? = nil, accountName: String? = nil, accountType: String? = nil, apiKey: String? = nil, authMethodCode: String? = nil, contractCostMultiplier: String? = nil, defaultBaseUrl: String? = nil, environment: Int? = nil, externalAccountId: String? = nil, memberships: [CreateUpstreamAccountMembershipInput]? = nil, mockEnabled: Bool? = nil, preferredEndpointId: String? = nil, protocols: [LlmProtocolConfig]? = nil, quotaLimit: String? = nil, regionCode: String? = nil, rpmLimit: String? = nil, status: Int? = nil, supplierId: String? = nil, timeoutMs: Int? = nil, upstreamBalanceCurrency: String? = nil) {
        self.accountCode = accountCode
        self.accountName = accountName
        self.accountType = accountType
        self.apiKey = apiKey
        self.authMethodCode = authMethodCode
        self.contractCostMultiplier = contractCostMultiplier
        self.defaultBaseUrl = defaultBaseUrl
        self.environment = environment
        self.externalAccountId = externalAccountId
        self.memberships = memberships
        self.mockEnabled = mockEnabled
        self.preferredEndpointId = preferredEndpointId
        self.protocols = protocols
        self.quotaLimit = quotaLimit
        self.regionCode = regionCode
        self.rpmLimit = rpmLimit
        self.status = status
        self.supplierId = supplierId
        self.timeoutMs = timeoutMs
        self.upstreamBalanceCurrency = upstreamBalanceCurrency
    }
}

public struct CreateUpstreamSupplierRechargeOrderRequest: Codable {
    public let amount: String?
    public let packageId: String?
    public let paymentMethod: String?


    public init(amount: String? = nil, packageId: String? = nil, paymentMethod: String? = nil) {
        self.amount = amount
        self.packageId = packageId
        self.paymentMethod = paymentMethod
    }
}

public struct CreateUpstreamSupplierRequest: Codable {
    public let adapterCode: String?
    public let defaultBaseUrl: String?
    public let defaultVendorCode: String?
    public let description: String?
    public let displayName: String?
    public let docsUrl: String?
    public let environment: Int?
    public let modelBlacklist: [UpstreamSupplierModelListEntry]?
    public let modelWhitelist: [UpstreamSupplierModelListEntry]?
    public let protocols: [LlmProtocolConfig]?
    public let regionCode: String?
    public let sortOrder: Int?
    public let status: Int?
    public let supplierCode: String?
    public let supplierName: String?
    public let supplierType: String?
    public let websiteUrl: String?


    public init(adapterCode: String? = nil, defaultBaseUrl: String? = nil, defaultVendorCode: String? = nil, description: String? = nil, displayName: String? = nil, docsUrl: String? = nil, environment: Int? = nil, modelBlacklist: [UpstreamSupplierModelListEntry]? = nil, modelWhitelist: [UpstreamSupplierModelListEntry]? = nil, protocols: [LlmProtocolConfig]? = nil, regionCode: String? = nil, sortOrder: Int? = nil, status: Int? = nil, supplierCode: String? = nil, supplierName: String? = nil, supplierType: String? = nil, websiteUrl: String? = nil) {
        self.adapterCode = adapterCode
        self.defaultBaseUrl = defaultBaseUrl
        self.defaultVendorCode = defaultVendorCode
        self.description = description
        self.displayName = displayName
        self.docsUrl = docsUrl
        self.environment = environment
        self.modelBlacklist = modelBlacklist
        self.modelWhitelist = modelWhitelist
        self.protocols = protocols
        self.regionCode = regionCode
        self.sortOrder = sortOrder
        self.status = status
        self.supplierCode = supplierCode
        self.supplierName = supplierName
        self.supplierType = supplierType
        self.websiteUrl = websiteUrl
    }
}

public struct DashboardAdminOverviewRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DataCenterAudit: Codable {
    public let action: String?
    public let actor_: String?
    public let at: String?
    public let id: String?
    public let object: String?
    public let result: String?
    public let rowCount: String?


    public init(action: String? = nil, actor_: String? = nil, at: String? = nil, id: String? = nil, object: String? = nil, result: String? = nil, rowCount: String? = nil) {
        self.action = action
        self.actor_ = actor_
        self.at = at
        self.id = id
        self.object = object
        self.result = result
        self.rowCount = rowCount
    }
}

public struct DataCenterAuditPage: Codable {
    public let items: [DataCenterAudit]?
    public let pageInfo: PageInfo?


    public init(items: [DataCenterAudit]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct DataCenterAuditsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DataCenterExport: Codable {
    public let datasetName: String?
    public let expiresAt: String?
    public let id: String?
    public let requestedBy: String?
    public let rowCount: String?
    public let status: String?


    public init(datasetName: String? = nil, expiresAt: String? = nil, id: String? = nil, requestedBy: String? = nil, rowCount: String? = nil, status: String? = nil) {
        self.datasetName = datasetName
        self.expiresAt = expiresAt
        self.id = id
        self.requestedBy = requestedBy
        self.rowCount = rowCount
        self.status = status
    }
}

public struct DataCenterExportPage: Codable {
    public let items: [DataCenterExport]?
    public let pageInfo: PageInfo?


    public init(items: [DataCenterExport]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct DataCenterExportsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DataCenterOverview: Codable {
    public let pendingExports: String?
    public let sources: String?
    public let successRate: String?
    public let tables: String?
    public let todayInstances: String?


    public init(pendingExports: String? = nil, sources: String? = nil, successRate: String? = nil, tables: String? = nil, todayInstances: String? = nil) {
        self.pendingExports = pendingExports
        self.sources = sources
        self.successRate = successRate
        self.tables = tables
        self.todayInstances = todayInstances
    }
}

public struct DataCenterSource: Codable {
    public let health: String?
    public let id: String?
    public let kind: String?
    public let lastTestedAt: String?
    public let name: String?
    public let tableCount: String?


    public init(health: String? = nil, id: String? = nil, kind: String? = nil, lastTestedAt: String? = nil, name: String? = nil, tableCount: String? = nil) {
        self.health = health
        self.id = id
        self.kind = kind
        self.lastTestedAt = lastTestedAt
        self.name = name
        self.tableCount = tableCount
    }
}

public struct DataCenterSourcePage: Codable {
    public let items: [DataCenterSource]?
    public let pageInfo: PageInfo?


    public init(items: [DataCenterSource]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct DataCenterTable: Codable {
    public let columnCount: Int?
    public let id: String?
    public let kind: String?
    public let name: String?
    public let owner: String?
    public let rowCount: String?
    public let updatedAt: String?


    public init(columnCount: Int? = nil, id: String? = nil, kind: String? = nil, name: String? = nil, owner: String? = nil, rowCount: String? = nil, updatedAt: String? = nil) {
        self.columnCount = columnCount
        self.id = id
        self.kind = kind
        self.name = name
        self.owner = owner
        self.rowCount = rowCount
        self.updatedAt = updatedAt
    }
}

public struct DataCenterTablePage: Codable {
    public let items: [DataCenterTable]?
    public let pageInfo: PageInfo?


    public init(items: [DataCenterTable]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct DataCenterTablesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DataSourcesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DefaultBucketsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DefaultBucketsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DefaultRegionsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DefaultRegionsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DefaultRegionsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct DefaultUpstreamAccountInitializationItem: Codable {
    public let accountCode: String?
    public let accountName: String?
    public let groupCodes: [String]?
    public let status: String?
    public let supplierCode: String?
    public let supplierType: String?
    public let vendorCode: String?
    public let vendorName: String?


    public init(accountCode: String? = nil, accountName: String? = nil, groupCodes: [String]? = nil, status: String? = nil, supplierCode: String? = nil, supplierType: String? = nil, vendorCode: String? = nil, vendorName: String? = nil) {
        self.accountCode = accountCode
        self.accountName = accountName
        self.groupCodes = groupCodes
        self.status = status
        self.supplierCode = supplierCode
        self.supplierType = supplierType
        self.vendorCode = vendorCode
        self.vendorName = vendorName
    }
}

public struct DefaultUpstreamAccountsInitialization: Codable {
    public let accountsCreated: Int?
    public let accountsSkipped: Int?
    public let groupsCreated: Int?
    public let groupsSkipped: Int?
    public let items: [DefaultUpstreamAccountInitializationItem]?
    public let locale: String?
    public let suppliersCreated: Int?
    public let suppliersSkipped: Int?
    public let suppliersTotal: Int?
    public let suppliersUpdated: Int?


    public init(accountsCreated: Int? = nil, accountsSkipped: Int? = nil, groupsCreated: Int? = nil, groupsSkipped: Int? = nil, items: [DefaultUpstreamAccountInitializationItem]? = nil, locale: String? = nil, suppliersCreated: Int? = nil, suppliersSkipped: Int? = nil, suppliersTotal: Int? = nil, suppliersUpdated: Int? = nil) {
        self.accountsCreated = accountsCreated
        self.accountsSkipped = accountsSkipped
        self.groupsCreated = groupsCreated
        self.groupsSkipped = groupsSkipped
        self.items = items
        self.locale = locale
        self.suppliersCreated = suppliersCreated
        self.suppliersSkipped = suppliersSkipped
        self.suppliersTotal = suppliersTotal
        self.suppliersUpdated = suppliersUpdated
    }
}

public struct DiscoverUpstreamAccountModelsRequest: Codable {
    public let accountId: String?
    public let apiKey: String?
    public let authMethodCode: String?
    public let baseUrl: String?
    public let supplierId: String?
    public let timeoutMs: Int?


    public init(accountId: String? = nil, apiKey: String? = nil, authMethodCode: String? = nil, baseUrl: String? = nil, supplierId: String? = nil, timeoutMs: Int? = nil) {
        self.accountId = accountId
        self.apiKey = apiKey
        self.authMethodCode = authMethodCode
        self.baseUrl = baseUrl
        self.supplierId = supplierId
        self.timeoutMs = timeoutMs
    }
}

public struct DiscoverUpstreamAccountModelsResponse: Codable {
    public let accountId: String?
    public let authMethodCode: String?
    public let baseUrl: String?
    public let discoveredAt: String?
    public let latencyMs: String?
    public let models: [String]?
    public let statusCode: Int?
    public let supplierCode: String?
    public let supplierId: String?


    public init(accountId: String? = nil, authMethodCode: String? = nil, baseUrl: String? = nil, discoveredAt: String? = nil, latencyMs: String? = nil, models: [String]? = nil, statusCode: Int? = nil, supplierCode: String? = nil, supplierId: String? = nil) {
        self.accountId = accountId
        self.authMethodCode = authMethodCode
        self.baseUrl = baseUrl
        self.discoveredAt = discoveredAt
        self.latencyMs = latencyMs
        self.models = models
        self.statusCode = statusCode
        self.supplierCode = supplierCode
        self.supplierId = supplierId
    }
}

public struct ExchangeRuleMutationRequest: Codable {
    public let rate: String?
    public let sourceAssetType: String?
    public let status: String?
    public let targetAssetType: String?


    public init(rate: String? = nil, sourceAssetType: String? = nil, status: String? = nil, targetAssetType: String? = nil) {
        self.rate = rate
        self.sourceAssetType = sourceAssetType
        self.status = status
        self.targetAssetType = targetAssetType
    }
}

public struct ExchangeRulesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ExchangeRulesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ExplainUpstreamAccountGroupRouteRequest: Codable {
    public let apiCode: String?
    public let apiKeyId: String?
    public let billingMeter: String?
    public let capability: String?
    public let catalogKey: String?
    public let model: String?
    public let resourceCode: String?
    public let routeKey: String?


    public init(apiCode: String? = nil, apiKeyId: String? = nil, billingMeter: String? = nil, capability: String? = nil, catalogKey: String? = nil, model: String? = nil, resourceCode: String? = nil, routeKey: String? = nil) {
        self.apiCode = apiCode
        self.apiKeyId = apiKeyId
        self.billingMeter = billingMeter
        self.capability = capability
        self.catalogKey = catalogKey
        self.model = model
        self.resourceCode = resourceCode
        self.routeKey = routeKey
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

public struct FirewallRuleItem: Codable {
    public let id: String?
    public let reason: String?
    public let time: String?
    public let type: String?
    public let value: String?


    public init(id: String? = nil, reason: String? = nil, time: String? = nil, type: String? = nil, value: String? = nil) {
        self.id = id
        self.reason = reason
        self.time = time
        self.type = type
        self.value = value
    }
}

public struct FirewallRulePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct FirewallsRulesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct FirewallsRulesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct GcJobsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct GcJobsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct InitializeDefaultUpstreamAccountsRequest: Codable {
    public let locale: String?


    public init(locale: String? = nil) {
        self.locale = locale
    }
}

public struct InitializeDefaultUpstreamAccountsResponse: Codable {
    public let item: DefaultUpstreamAccountsInitialization?


    public init(item: DefaultUpstreamAccountsInitialization? = nil) {
        self.item = item
    }
}

public struct InitializeOfficialUpstreamAccountGroupsRequest: Codable {
    public let dryRun: Bool?
    public let locale: String?


    public init(dryRun: Bool? = nil, locale: String? = nil) {
        self.dryRun = dryRun
        self.locale = locale
    }
}

public struct InitializeOfficialUpstreamAccountGroupsResponse: Codable {
    public let item: OfficialUpstreamAccountGroupsInitialization?


    public init(item: OfficialUpstreamAccountGroupsInitialization? = nil) {
        self.item = item
    }
}

public struct InstallationStatusResponse: Codable {
    public let catalogSource: String?
    public let catalogVersion: String?
    public let changed: Bool?
    public let environment: String?
    public let externalCatalog: Bool?
    public let lastCatalogRefreshStatus: String?
    public let schemaVersion: String?
    public let seedProfile: String?
    public let status: String?


    public init(catalogSource: String? = nil, catalogVersion: String? = nil, changed: Bool? = nil, environment: String? = nil, externalCatalog: Bool? = nil, lastCatalogRefreshStatus: String? = nil, schemaVersion: String? = nil, seedProfile: String? = nil, status: String? = nil) {
        self.catalogSource = catalogSource
        self.catalogVersion = catalogVersion
        self.changed = changed
        self.environment = environment
        self.externalCatalog = externalCatalog
        self.lastCatalogRefreshStatus = lastCatalogRefreshStatus
        self.schemaVersion = schemaVersion
        self.seedProfile = seedProfile
        self.status = status
    }
}

public struct InstallationStatusRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct IpLimitRuleItem: Codable {
    public let blockDuration: String?
    public let id: String?
    public let rpm: Double?
    public let rps: Double?
    public let ruleName: String?
    public let status: String?
    public let targetIp: String?


    public init(blockDuration: String? = nil, id: String? = nil, rpm: Double? = nil, rps: Double? = nil, ruleName: String? = nil, status: String? = nil, targetIp: String? = nil) {
        self.blockDuration = blockDuration
        self.id = id
        self.rpm = rpm
        self.rps = rps
        self.ruleName = ruleName
        self.status = status
        self.targetIp = targetIp
    }
}

public struct IpLimitRulePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct LlmProtocolConfig: Codable {
    public let baseUrl: String?
    public let protocolCode: String?


    public init(baseUrl: String? = nil, protocolCode: String? = nil) {
        self.baseUrl = baseUrl
        self.protocolCode = protocolCode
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

public struct ModelLimitRuleItem: Codable {
    public let accountGroup: String?
    public let accountGroupId: String?
    public let accountGroupName: String?
    public let id: String?
    public let model: String?
    public let rpm: Double?
    public let status: String?
    public let tpm: Double?


    public init(accountGroup: String? = nil, accountGroupId: String? = nil, accountGroupName: String? = nil, id: String? = nil, model: String? = nil, rpm: Double? = nil, status: String? = nil, tpm: Double? = nil) {
        self.accountGroup = accountGroup
        self.accountGroupId = accountGroupId
        self.accountGroupName = accountGroupName
        self.id = id
        self.model = model
        self.rpm = rpm
        self.status = status
        self.tpm = tpm
    }
}

public struct ModelLimitRulePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct MonitorAlertPage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct MonitorAlertsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct MonitorNodePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct MonitorNodesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct MonitorPerformanceListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct MonitorPerformancePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct NoData: Codable {

    public init() {}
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

public struct OfficialPricingProductCatalogResponse: Codable {
    public let groups: [OfficialPricingProductGroupFacet]?
    public let items: [OfficialPricingProductGroup]?
    public let pageInfo: PageInfo?
    public let regions: [OfficialPricingProductRegionFacet]?
    public let vendors: [OfficialPricingProductVendorFacet]?


    public init(groups: [OfficialPricingProductGroupFacet]? = nil, items: [OfficialPricingProductGroup]? = nil, pageInfo: PageInfo? = nil, regions: [OfficialPricingProductRegionFacet]? = nil, vendors: [OfficialPricingProductVendorFacet]? = nil) {
        self.groups = groups
        self.items = items
        self.pageInfo = pageInfo
        self.regions = regions
        self.vendors = vendors
    }
}

public struct OfficialPricingProductGroup: Codable {
    public let availableRegions: [OfficialPricingRegionOption]?
    public let catalogKey: String?
    public let currencyCode: String?
    public let defaultRegionCode: String?
    public let groupCodes: [String]?
    public let groupKey: String?
    public let priceBookCode: String?
    public let priceBookVersion: String?
    public let productCode: String?
    public let productDisplayName: String?
    public let productKind: String?
    public let providerCode: String?
    public let rates: [OfficialPricingRate]?
    public let regionCode: String?
    public let regionFallback: Bool?
    public let resourceCode: String?
    public let resourceDisplayName: String?
    public let resourceType: String?
    public let vendorCode: String?


    public init(availableRegions: [OfficialPricingRegionOption]? = nil, catalogKey: String? = nil, currencyCode: String? = nil, defaultRegionCode: String? = nil, groupCodes: [String]? = nil, groupKey: String? = nil, priceBookCode: String? = nil, priceBookVersion: String? = nil, productCode: String? = nil, productDisplayName: String? = nil, productKind: String? = nil, providerCode: String? = nil, rates: [OfficialPricingRate]? = nil, regionCode: String? = nil, regionFallback: Bool? = nil, resourceCode: String? = nil, resourceDisplayName: String? = nil, resourceType: String? = nil, vendorCode: String? = nil) {
        self.availableRegions = availableRegions
        self.catalogKey = catalogKey
        self.currencyCode = currencyCode
        self.defaultRegionCode = defaultRegionCode
        self.groupCodes = groupCodes
        self.groupKey = groupKey
        self.priceBookCode = priceBookCode
        self.priceBookVersion = priceBookVersion
        self.productCode = productCode
        self.productDisplayName = productDisplayName
        self.productKind = productKind
        self.providerCode = providerCode
        self.rates = rates
        self.regionCode = regionCode
        self.regionFallback = regionFallback
        self.resourceCode = resourceCode
        self.resourceDisplayName = resourceDisplayName
        self.resourceType = resourceType
        self.vendorCode = vendorCode
    }
}

public struct OfficialPricingProductGroupFacet: Codable {
    public let code: String?
    public let count: String?
    public let id: String?


    public init(code: String? = nil, count: String? = nil, id: String? = nil) {
        self.code = code
        self.count = count
        self.id = id
    }
}

public struct OfficialPricingProductRegionFacet: Codable {
    public let code: String?
    public let count: String?
    public let id: String?


    public init(code: String? = nil, count: String? = nil, id: String? = nil) {
        self.code = code
        self.count = count
        self.id = id
    }
}

public struct OfficialPricingProductVendorFacet: Codable {
    public let code: String?
    public let count: String?
    public let id: String?


    public init(code: String? = nil, count: String? = nil, id: String? = nil) {
        self.code = code
        self.count = count
        self.id = id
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

public struct OfficialPricingRefreshResponse: Codable {
    public let catalogVersion: String?
    public let changed: Bool?
    public let deprecatedPriceSettingCount: Int?
    public let mode: String?
    public let modelCount: Int?
    public let priceBookCount: Int?
    public let priceCount: Int?
    public let rateCount: Int?
    public let removedPriceSettingCount: Int?
    public let restoredPriceSettingCount: Int?
    public let snapshotId: String?
    public let source: String?
    public let syncRunId: String?
    public let synced: Bool?
    public let vendorCount: Int?


    public init(catalogVersion: String? = nil, changed: Bool? = nil, deprecatedPriceSettingCount: Int? = nil, mode: String? = nil, modelCount: Int? = nil, priceBookCount: Int? = nil, priceCount: Int? = nil, rateCount: Int? = nil, removedPriceSettingCount: Int? = nil, restoredPriceSettingCount: Int? = nil, snapshotId: String? = nil, source: String? = nil, syncRunId: String? = nil, synced: Bool? = nil, vendorCount: Int? = nil) {
        self.catalogVersion = catalogVersion
        self.changed = changed
        self.deprecatedPriceSettingCount = deprecatedPriceSettingCount
        self.mode = mode
        self.modelCount = modelCount
        self.priceBookCount = priceBookCount
        self.priceCount = priceCount
        self.rateCount = rateCount
        self.removedPriceSettingCount = removedPriceSettingCount
        self.restoredPriceSettingCount = restoredPriceSettingCount
        self.snapshotId = snapshotId
        self.source = source
        self.syncRunId = syncRunId
        self.synced = synced
        self.vendorCount = vendorCount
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

public struct OfficialPricingRegionOption: Codable {
    public let currencyCode: String?
    public let isGlobal: Bool?
    public let rateCount: Int?
    public let regionCode: String?


    public init(currencyCode: String? = nil, isGlobal: Bool? = nil, rateCount: Int? = nil, regionCode: String? = nil) {
        self.currencyCode = currencyCode
        self.isGlobal = isGlobal
        self.rateCount = rateCount
        self.regionCode = regionCode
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

public struct OfficialProductsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OfficialRatesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OfficialRatesRefreshResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OfficialUpstreamAccountGroupPlanItem: Codable {
    public let groupCode: String?
    public let groupName: String?
    public let groupType: String?
    public let vendorCode: String?
    public let vendorName: String?


    public init(groupCode: String? = nil, groupName: String? = nil, groupType: String? = nil, vendorCode: String? = nil, vendorName: String? = nil) {
        self.groupCode = groupCode
        self.groupName = groupName
        self.groupType = groupType
        self.vendorCode = vendorCode
        self.vendorName = vendorName
    }
}

public struct OfficialUpstreamAccountGroupsInitialization: Codable {
    public let created: [OfficialUpstreamAccountGroupPlanItem]?
    public let createdCount: Int?
    public let dryRun: Bool?
    public let locale: String?
    public let planned: [OfficialUpstreamAccountGroupPlanItem]?
    public let skipped: [OfficialUpstreamAccountGroupPlanItem]?


    public init(created: [OfficialUpstreamAccountGroupPlanItem]? = nil, createdCount: Int? = nil, dryRun: Bool? = nil, locale: String? = nil, planned: [OfficialUpstreamAccountGroupPlanItem]? = nil, skipped: [OfficialUpstreamAccountGroupPlanItem]? = nil) {
        self.created = created
        self.createdCount = createdCount
        self.dryRun = dryRun
        self.locale = locale
        self.planned = planned
        self.skipped = skipped
    }
}

public struct OssQuotasCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OssQuotasListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OssStorageReconciliationRunsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OssStorageReconciliationRunsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OssUsageListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct OverviewRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PackagesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PackagesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PackagesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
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

public struct PaymentProviderInventoryItem: Codable {
    public let capabilities: [String]?
    public let createdAt: String?
    public let displayName: String?
    public let id: String?
    public let providerCode: String?
    public let providerType: String?
    public let sortOrder: Int?
    public let status: String?
    public let supportedCountries: [String]?
    public let supportedCurrencies: [String]?
    public let updatedAt: String?


    public init(capabilities: [String]? = nil, createdAt: String? = nil, displayName: String? = nil, id: String? = nil, providerCode: String? = nil, providerType: String? = nil, sortOrder: Int? = nil, status: String? = nil, supportedCountries: [String]? = nil, supportedCurrencies: [String]? = nil, updatedAt: String? = nil) {
        self.capabilities = capabilities
        self.createdAt = createdAt
        self.displayName = displayName
        self.id = id
        self.providerCode = providerCode
        self.providerType = providerType
        self.sortOrder = sortOrder
        self.status = status
        self.supportedCountries = supportedCountries
        self.supportedCurrencies = supportedCurrencies
        self.updatedAt = updatedAt
    }
}

public struct PaymentProviderInventoryListResponse: Codable {
    public let items: [PaymentProviderInventoryItem]?
    public let pageInfo: PageInfo?


    public init(items: [PaymentProviderInventoryItem]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct PaymentProviderMutationResponse: Codable {
    public let provider: [String: String]?


    public init(provider: [String: String]? = nil) {
        self.provider = provider
    }
}

public struct PlansCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PlansListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PlansRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PlansUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PriceSettingUpsertRequest: Codable {
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let formulaMode: String?
    public let markupAmount: String?
    public let multiplier: String?
    public let officialRateCode: String?
    public let pricingPlanId: String?
    public let priority: String?
    public let ruleId: String?
    public let schedule: [String: Any]?
    public let status: String?
    public let unitPriceOverride: String?


    public init(effectiveFrom: String? = nil, effectiveTo: String? = nil, formulaMode: String? = nil, markupAmount: String? = nil, multiplier: String? = nil, officialRateCode: String? = nil, pricingPlanId: String? = nil, priority: String? = nil, ruleId: String? = nil, schedule: [String: Any]? = nil, status: String? = nil, unitPriceOverride: String? = nil) {
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.formulaMode = formulaMode
        self.markupAmount = markupAmount
        self.multiplier = multiplier
        self.officialRateCode = officialRateCode
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.ruleId = ruleId
        self.schedule = schedule
        self.status = status
        self.unitPriceOverride = unitPriceOverride
    }
}

public struct PriceSettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PriceSettingsUpsertResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct PricingDefaultRegionCreateRequest: Codable {
    public let catalogKey: String?
    public let currencyCode: String?
    public let defaultRegionCode: String?
    public let description: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let productCode: String?
    public let providerCode: String?
    public let resourceCode: String?
    public let vendorCode: String?


    public init(catalogKey: String? = nil, currencyCode: String? = nil, defaultRegionCode: String? = nil, description: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, productCode: String? = nil, providerCode: String? = nil, resourceCode: String? = nil, vendorCode: String? = nil) {
        self.catalogKey = catalogKey
        self.currencyCode = currencyCode
        self.defaultRegionCode = defaultRegionCode
        self.description = description
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.productCode = productCode
        self.providerCode = providerCode
        self.resourceCode = resourceCode
        self.vendorCode = vendorCode
    }
}

public struct PricingPlanCreateRequest: Codable {
    public let basePriceSide: String?
    public let chargeMode: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let minimumChargeAmount: String?
    public let planCode: String?
    public let planName: String?
    public let roundingMode: String?
    public let settlementMode: String?
    public let status: String?


    public init(basePriceSide: String? = nil, chargeMode: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, minimumChargeAmount: String? = nil, planCode: String? = nil, planName: String? = nil, roundingMode: String? = nil, settlementMode: String? = nil, status: String? = nil) {
        self.basePriceSide = basePriceSide
        self.chargeMode = chargeMode
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.minimumChargeAmount = minimumChargeAmount
        self.planCode = planCode
        self.planName = planName
        self.roundingMode = roundingMode
        self.settlementMode = settlementMode
        self.status = status
    }
}

public struct PricingPlanUpdateRequest: Codable {
    public let basePriceSide: String?
    public let chargeMode: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let minimumChargeAmount: String?
    public let planCode: String?
    public let planName: String?
    public let roundingMode: String?
    public let settlementMode: String?
    public let status: String?


    public init(basePriceSide: String? = nil, chargeMode: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, minimumChargeAmount: String? = nil, planCode: String? = nil, planName: String? = nil, roundingMode: String? = nil, settlementMode: String? = nil, status: String? = nil) {
        self.basePriceSide = basePriceSide
        self.chargeMode = chargeMode
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.minimumChargeAmount = minimumChargeAmount
        self.planCode = planCode
        self.planName = planName
        self.roundingMode = roundingMode
        self.settlementMode = settlementMode
        self.status = status
    }
}

public struct PricingRuleCreateRequest: Codable {
    public let catalogKey: String?
    public let conditions: [[String: Any]]?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let formulaMode: String?
    public let markupAmount: String?
    public let meterCode: String?
    public let multiplier: String?
    public let operationCode: String?
    public let pricingPlanId: String?
    public let priority: Int?
    public let productCode: String?
    public let providerCode: String?
    public let regionCode: String?
    public let ruleCode: String?
    public let schedule: [String: Any]?
    public let status: String?
    public let unitPriceOverride: String?


    public init(catalogKey: String? = nil, conditions: [[String: Any]]? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, formulaMode: String? = nil, markupAmount: String? = nil, meterCode: String? = nil, multiplier: String? = nil, operationCode: String? = nil, pricingPlanId: String? = nil, priority: Int? = nil, productCode: String? = nil, providerCode: String? = nil, regionCode: String? = nil, ruleCode: String? = nil, schedule: [String: Any]? = nil, status: String? = nil, unitPriceOverride: String? = nil) {
        self.catalogKey = catalogKey
        self.conditions = conditions
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.formulaMode = formulaMode
        self.markupAmount = markupAmount
        self.meterCode = meterCode
        self.multiplier = multiplier
        self.operationCode = operationCode
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.productCode = productCode
        self.providerCode = providerCode
        self.regionCode = regionCode
        self.ruleCode = ruleCode
        self.schedule = schedule
        self.status = status
        self.unitPriceOverride = unitPriceOverride
    }
}

public struct PricingRuleUpdateRequest: Codable {
    public let catalogKey: String?
    public let conditions: [[String: Any]]?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let formulaMode: String?
    public let markupAmount: String?
    public let meterCode: String?
    public let multiplier: String?
    public let operationCode: String?
    public let pricingPlanId: String?
    public let priority: Int?
    public let productCode: String?
    public let providerCode: String?
    public let regionCode: String?
    public let ruleCode: String?
    public let schedule: [String: Any]?
    public let status: String?
    public let unitPriceOverride: String?


    public init(catalogKey: String? = nil, conditions: [[String: Any]]? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, formulaMode: String? = nil, markupAmount: String? = nil, meterCode: String? = nil, multiplier: String? = nil, operationCode: String? = nil, pricingPlanId: String? = nil, priority: Int? = nil, productCode: String? = nil, providerCode: String? = nil, regionCode: String? = nil, ruleCode: String? = nil, schedule: [String: Any]? = nil, status: String? = nil, unitPriceOverride: String? = nil) {
        self.catalogKey = catalogKey
        self.conditions = conditions
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.formulaMode = formulaMode
        self.markupAmount = markupAmount
        self.meterCode = meterCode
        self.multiplier = multiplier
        self.operationCode = operationCode
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.productCode = productCode
        self.providerCode = providerCode
        self.regionCode = regionCode
        self.ruleCode = ruleCode
        self.schedule = schedule
        self.status = status
        self.unitPriceOverride = unitPriceOverride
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

public struct ProvidersListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ProvidersUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateCardCreateRequest: Codable {
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let pricingPlanId: String?
    public let priority: Int?
    public let status: String?
    public let subjectCode: String?
    public let subjectId: String?
    public let subjectType: String?


    public init(effectiveFrom: String? = nil, effectiveTo: String? = nil, pricingPlanId: String? = nil, priority: Int? = nil, status: String? = nil, subjectCode: String? = nil, subjectId: String? = nil, subjectType: String? = nil) {
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.status = status
        self.subjectCode = subjectCode
        self.subjectId = subjectId
        self.subjectType = subjectType
    }
}

public struct RateCardUpdateRequest: Codable {
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let pricingPlanId: String?
    public let priority: Int?
    public let status: String?
    public let subjectCode: String?
    public let subjectId: String?
    public let subjectType: String?


    public init(effectiveFrom: String? = nil, effectiveTo: String? = nil, pricingPlanId: String? = nil, priority: Int? = nil, status: String? = nil, subjectCode: String? = nil, subjectId: String? = nil, subjectType: String? = nil) {
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.pricingPlanId = pricingPlanId
        self.priority = priority
        self.status = status
        self.subjectCode = subjectCode
        self.subjectId = subjectId
        self.subjectType = subjectType
    }
}

public struct RateCardsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateCardsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateCardsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateLimitsApiKeysCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateLimitsApiKeysListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateLimitsIpCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateLimitsIpListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateLimitsModelsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RateLimitsModelsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReactivateUpstreamAccountCredentialRequest: Codable {
    public let credentialName: String?
    public let priority: Int?


    public init(credentialName: String? = nil, priority: Int? = nil) {
        self.credentialName = credentialName
        self.priority = priority
    }
}

public struct RechargePackageMutationRequest: Codable {
    public let bonusPoints: String?
    public let currencyCode: String?
    public let discount: Int?
    public let priceAmount: String?
    public let status: String?


    public init(bonusPoints: String? = nil, currencyCode: String? = nil, discount: Int? = nil, priceAmount: String? = nil, status: String? = nil) {
        self.bonusPoints = bonusPoints
        self.currencyCode = currencyCode
        self.discount = discount
        self.priceAmount = priceAmount
        self.status = status
    }
}

public struct RechargePackagePage: Codable {
    public let items: [AdminRechargePackage]?
    public let pageInfo: PageInfo?


    public init(items: [AdminRechargePackage]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct RechargeRecordsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RechargeRecordsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RechargeSettingsUpdateRequest: Codable {
    public let baseCurrencyCode: String?
    public let basePointsPerCny: String?
    public let currencyToCnyRates: [String: String]?


    public init(baseCurrencyCode: String? = nil, basePointsPerCny: String? = nil, currencyToCnyRates: [String: String]? = nil) {
        self.baseCurrencyCode = baseCurrencyCode
        self.basePointsPerCny = basePointsPerCny
        self.currencyToCnyRates = currencyToCnyRates
    }
}

public struct RecordsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RecordsSummaryRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReferralRelationsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReferralStatsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReferralStrategiesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReferralStrategiesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReferralStrategiesRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReferralStrategiesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ReplaceUpstreamAccountGroupMembersRequest: Codable {
    public let items: [UpstreamAccountGroupMemberInput]?


    public init(items: [UpstreamAccountGroupMemberInput]? = nil) {
        self.items = items
    }
}

public struct ReplaceUpstreamAccountGroupResourcePricesRequest: Codable {
    public let items: [UpstreamAccountGroupResourcePriceInput]?


    public init(items: [UpstreamAccountGroupResourcePriceInput]? = nil) {
        self.items = items
    }
}

public struct ReplaceUpstreamAccountGroupResourcesRequest: Codable {
    public let items: [UpstreamResourceEntitlementInput]?


    public init(items: [UpstreamResourceEntitlementInput]? = nil) {
        self.items = items
    }
}

public struct ReplaceUpstreamAccountResourcesRequest: Codable {
    public let items: [UpstreamResourceEntitlementInput]?


    public init(items: [UpstreamResourceEntitlementInput]? = nil) {
        self.items = items
    }
}

public struct ReplaceUpstreamSupplierAuthMethodsRequest: Codable {
    public let items: [UpstreamSupplierAuthMethodInput]?


    public init(items: [UpstreamSupplierAuthMethodInput]? = nil) {
        self.items = items
    }
}

public struct ReplaceUpstreamSupplierEndpointsRequest: Codable {
    public let items: [UpstreamSupplierEndpointInput]?


    public init(items: [UpstreamSupplierEndpointInput]? = nil) {
        self.items = items
    }
}

public struct ReplaceUpstreamSupplierResourcesRequest: Codable {
    public let items: [UpstreamResourceEntitlementInput]?


    public init(items: [UpstreamResourceEntitlementInput]? = nil) {
        self.items = items
    }
}

public struct RulesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RulesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RulesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RuntimeRegionSettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct RuntimeRegionSettingsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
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

public struct ServiceNodesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceNodesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceNodesStatusUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceNodesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceRegistryDiscoverRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceRegistryInstancesCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceRegistryInstancesRenewUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceRegistryListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct ServiceRegistryServicesRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SettingsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SiteSettingsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct SiteSettingsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct TokenLimitRuleItem: Codable {
    public let burst: Double?
    public let id: String?
    public let keyPrefix: String?
    public let rpd: Double?
    public let rps: Double?
    public let status: String?
    public let user: String?


    public init(burst: Double? = nil, id: String? = nil, keyPrefix: String? = nil, rpd: Double? = nil, rps: Double? = nil, status: String? = nil, user: String? = nil) {
        self.burst = burst
        self.id = id
        self.keyPrefix = keyPrefix
        self.rpd = rpd
        self.rps = rps
        self.status = status
        self.user = user
    }
}

public struct TokenLimitRulePage: Codable {
    public let items: [[String: String]]?
    public let pageInfo: PageInfo?


    public init(items: [[String: String]]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpdatePaymentProviderRequest: Codable {
    public let displayName: String?
    public let displayNameI18n: [String: String]?
    public let reason: String?
    public let sortOrder: String?
    public let status: String?


    public init(displayName: String? = nil, displayNameI18n: [String: String]? = nil, reason: String? = nil, sortOrder: String? = nil, status: String? = nil) {
        self.displayName = displayName
        self.displayNameI18n = displayNameI18n
        self.reason = reason
        self.sortOrder = sortOrder
        self.status = status
    }
}

public struct UpdateUpstreamAccountGroupRequest: Codable {
    public let billingSchedule: UpstreamAccountGroupBillingSchedule?
    public let description: String?
    public let environment: Int?
    public let fallbackMode: String?
    public let groupName: String?
    public let groupType: String?
    public let isDefault: Bool?
    public let modalities: [String]?
    public let modelBlacklist: [[String: Any]]?
    public let modelWhitelist: [[String: Any]]?
    public let priority: Int?
    public let routingStrategy: String?
    public let saleMultiplier: String?
    public let status: Int?
    public let supportedModels: [[String: Any]]?
    public let supportedVendors: [String]?
    public let tags: [String]?


    public init(billingSchedule: UpstreamAccountGroupBillingSchedule? = nil, description: String? = nil, environment: Int? = nil, fallbackMode: String? = nil, groupName: String? = nil, groupType: String? = nil, isDefault: Bool? = nil, modalities: [String]? = nil, modelBlacklist: [[String: Any]]? = nil, modelWhitelist: [[String: Any]]? = nil, priority: Int? = nil, routingStrategy: String? = nil, saleMultiplier: String? = nil, status: Int? = nil, supportedModels: [[String: Any]]? = nil, supportedVendors: [String]? = nil, tags: [String]? = nil) {
        self.billingSchedule = billingSchedule
        self.description = description
        self.environment = environment
        self.fallbackMode = fallbackMode
        self.groupName = groupName
        self.groupType = groupType
        self.isDefault = isDefault
        self.modalities = modalities
        self.modelBlacklist = modelBlacklist
        self.modelWhitelist = modelWhitelist
        self.priority = priority
        self.routingStrategy = routingStrategy
        self.saleMultiplier = saleMultiplier
        self.status = status
        self.supportedModels = supportedModels
        self.supportedVendors = supportedVendors
        self.tags = tags
    }
}

public struct UpdateUpstreamAccountGroupTagRequest: Codable {
    public let colorToken: String?
    public let labelI18n: [String: String]?
    public let sortOrder: Int?
    public let status: Int?
    public let tagCode: String?


    public init(colorToken: String? = nil, labelI18n: [String: String]? = nil, sortOrder: Int? = nil, status: Int? = nil, tagCode: String? = nil) {
        self.colorToken = colorToken
        self.labelI18n = labelI18n
        self.sortOrder = sortOrder
        self.status = status
        self.tagCode = tagCode
    }
}

public struct UpdateUpstreamAccountRequest: Codable {
    public let accountName: String?
    public let accountType: String?
    public let authMethodCode: String?
    public let contractCostMultiplier: String?
    public let defaultBaseUrl: String?
    public let environment: Int?
    public let externalAccountId: String?
    public let memberships: [CreateUpstreamAccountMembershipInput]?
    public let mockEnabled: Bool?
    public let preferredEndpointId: String?
    public let protocols: [LlmProtocolConfig]?
    public let quotaLimit: String?
    public let regionCode: String?
    public let rpmLimit: String?
    public let status: Int?
    public let supplierId: String?
    public let timeoutMs: Int?
    public let upstreamBalanceCurrency: String?


    public init(accountName: String? = nil, accountType: String? = nil, authMethodCode: String? = nil, contractCostMultiplier: String? = nil, defaultBaseUrl: String? = nil, environment: Int? = nil, externalAccountId: String? = nil, memberships: [CreateUpstreamAccountMembershipInput]? = nil, mockEnabled: Bool? = nil, preferredEndpointId: String? = nil, protocols: [LlmProtocolConfig]? = nil, quotaLimit: String? = nil, regionCode: String? = nil, rpmLimit: String? = nil, status: Int? = nil, supplierId: String? = nil, timeoutMs: Int? = nil, upstreamBalanceCurrency: String? = nil) {
        self.accountName = accountName
        self.accountType = accountType
        self.authMethodCode = authMethodCode
        self.contractCostMultiplier = contractCostMultiplier
        self.defaultBaseUrl = defaultBaseUrl
        self.environment = environment
        self.externalAccountId = externalAccountId
        self.memberships = memberships
        self.mockEnabled = mockEnabled
        self.preferredEndpointId = preferredEndpointId
        self.protocols = protocols
        self.quotaLimit = quotaLimit
        self.regionCode = regionCode
        self.rpmLimit = rpmLimit
        self.status = status
        self.supplierId = supplierId
        self.timeoutMs = timeoutMs
        self.upstreamBalanceCurrency = upstreamBalanceCurrency
    }
}

public struct UpdateUpstreamSupplierRequest: Codable {
    public let adapterCode: String?
    public let defaultBaseUrl: String?
    public let defaultVendorCode: String?
    public let description: String?
    public let displayName: String?
    public let docsUrl: String?
    public let environment: Int?
    public let modelBlacklist: [UpstreamSupplierModelListEntry]?
    public let modelWhitelist: [UpstreamSupplierModelListEntry]?
    public let protocols: [LlmProtocolConfig]?
    public let regionCode: String?
    public let sortOrder: Int?
    public let status: Int?
    public let supplierName: String?
    public let supplierType: String?
    public let websiteUrl: String?


    public init(adapterCode: String? = nil, defaultBaseUrl: String? = nil, defaultVendorCode: String? = nil, description: String? = nil, displayName: String? = nil, docsUrl: String? = nil, environment: Int? = nil, modelBlacklist: [UpstreamSupplierModelListEntry]? = nil, modelWhitelist: [UpstreamSupplierModelListEntry]? = nil, protocols: [LlmProtocolConfig]? = nil, regionCode: String? = nil, sortOrder: Int? = nil, status: Int? = nil, supplierName: String? = nil, supplierType: String? = nil, websiteUrl: String? = nil) {
        self.adapterCode = adapterCode
        self.defaultBaseUrl = defaultBaseUrl
        self.defaultVendorCode = defaultVendorCode
        self.description = description
        self.displayName = displayName
        self.docsUrl = docsUrl
        self.environment = environment
        self.modelBlacklist = modelBlacklist
        self.modelWhitelist = modelWhitelist
        self.protocols = protocols
        self.regionCode = regionCode
        self.sortOrder = sortOrder
        self.status = status
        self.supplierName = supplierName
        self.supplierType = supplierType
        self.websiteUrl = websiteUrl
    }
}

public struct UpstreamAccount: Codable {
    public let accountCode: String?
    public let accountName: String?
    public let accountType: String?
    public let authMethodCode: String?
    public let contractCostMultiplier: String?
    public let defaultBaseUrl: String?
    public let environment: Int?
    public let externalAccountId: String?
    public let groupIds: [String]?
    public let healthStatus: Int?
    public let id: String?
    public let mockEnabled: Bool?
    public let preferredEndpointId: String?
    public let protocols: [LlmProtocolConfig]?
    public let quotaLimit: String?
    public let quotaUsed: String?
    public let regionCode: String?
    public let rpmLimit: String?
    public let status: Int?
    public let supplierCode: String?
    public let supplierId: String?
    public let timeoutMs: Int?
    public let updatedAt: String?
    public let upstreamBalanceAmount: String?
    public let upstreamBalanceCurrency: String?
    public let uuid: String?
    public let version: String?


    public init(accountCode: String? = nil, accountName: String? = nil, accountType: String? = nil, authMethodCode: String? = nil, contractCostMultiplier: String? = nil, defaultBaseUrl: String? = nil, environment: Int? = nil, externalAccountId: String? = nil, groupIds: [String]? = nil, healthStatus: Int? = nil, id: String? = nil, mockEnabled: Bool? = nil, preferredEndpointId: String? = nil, protocols: [LlmProtocolConfig]? = nil, quotaLimit: String? = nil, quotaUsed: String? = nil, regionCode: String? = nil, rpmLimit: String? = nil, status: Int? = nil, supplierCode: String? = nil, supplierId: String? = nil, timeoutMs: Int? = nil, updatedAt: String? = nil, upstreamBalanceAmount: String? = nil, upstreamBalanceCurrency: String? = nil, uuid: String? = nil, version: String? = nil) {
        self.accountCode = accountCode
        self.accountName = accountName
        self.accountType = accountType
        self.authMethodCode = authMethodCode
        self.contractCostMultiplier = contractCostMultiplier
        self.defaultBaseUrl = defaultBaseUrl
        self.environment = environment
        self.externalAccountId = externalAccountId
        self.groupIds = groupIds
        self.healthStatus = healthStatus
        self.id = id
        self.mockEnabled = mockEnabled
        self.preferredEndpointId = preferredEndpointId
        self.protocols = protocols
        self.quotaLimit = quotaLimit
        self.quotaUsed = quotaUsed
        self.regionCode = regionCode
        self.rpmLimit = rpmLimit
        self.status = status
        self.supplierCode = supplierCode
        self.supplierId = supplierId
        self.timeoutMs = timeoutMs
        self.updatedAt = updatedAt
        self.upstreamBalanceAmount = upstreamBalanceAmount
        self.upstreamBalanceCurrency = upstreamBalanceCurrency
        self.uuid = uuid
        self.version = version
    }
}

public struct UpstreamAccountCredential: Codable {
    public let authMethodCode: String?
    public let credentialName: String?
    public let credentialVersion: String?
    public let expiresAt: String?
    public let id: String?
    public let isActive: Bool?
    public let lastRotatedAt: String?
    public let lastUsedAt: String?
    public let lastVerifiedAt: String?
    public let maskedLabel: String?
    public let priority: Int?
    public let status: Int?


    public init(authMethodCode: String? = nil, credentialName: String? = nil, credentialVersion: String? = nil, expiresAt: String? = nil, id: String? = nil, isActive: Bool? = nil, lastRotatedAt: String? = nil, lastUsedAt: String? = nil, lastVerifiedAt: String? = nil, maskedLabel: String? = nil, priority: Int? = nil, status: Int? = nil) {
        self.authMethodCode = authMethodCode
        self.credentialName = credentialName
        self.credentialVersion = credentialVersion
        self.expiresAt = expiresAt
        self.id = id
        self.isActive = isActive
        self.lastRotatedAt = lastRotatedAt
        self.lastUsedAt = lastUsedAt
        self.lastVerifiedAt = lastVerifiedAt
        self.maskedLabel = maskedLabel
        self.priority = priority
        self.status = status
    }
}

public struct UpstreamAccountCredentialItemResponse: Codable {
    public let item: UpstreamAccountCredential?


    public init(item: UpstreamAccountCredential? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountCredentialListResponse: Codable {
    public let items: [UpstreamAccountCredential]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamAccountCredential]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountCredentialSecret: Codable {
    public let accountId: String?
    public let authMethodCode: String?
    public let credentialName: String?
    public let credentialVersion: String?
    public let id: String?
    public let isActive: Bool?
    public let maskedLabel: String?
    public let secret: String?
    public let status: Int?


    public init(accountId: String? = nil, authMethodCode: String? = nil, credentialName: String? = nil, credentialVersion: String? = nil, id: String? = nil, isActive: Bool? = nil, maskedLabel: String? = nil, secret: String? = nil, status: Int? = nil) {
        self.accountId = accountId
        self.authMethodCode = authMethodCode
        self.credentialName = credentialName
        self.credentialVersion = credentialVersion
        self.id = id
        self.isActive = isActive
        self.maskedLabel = maskedLabel
        self.secret = secret
        self.status = status
    }
}

public struct UpstreamAccountCredentialSecretItemResponse: Codable {
    public let item: UpstreamAccountCredentialSecret?


    public init(item: UpstreamAccountCredentialSecret? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountGroup: Codable {
    public let billingSchedule: UpstreamAccountGroupBillingSchedule?
    public let description: String?
    public let environment: Int?
    public let fallbackMode: String?
    public let groupCode: String?
    public let groupName: String?
    public let groupNameI18n: String?
    public let groupType: String?
    public let id: String?
    public let isDefault: Bool?
    public let modalities: [String]?
    public let modelBlacklist: [UpstreamAccountGroupModelListEntry]?
    public let modelWhitelist: [UpstreamAccountGroupModelListEntry]?
    public let priority: Int?
    public let routingStrategy: String?
    public let saleMultiplier: String?
    public let status: Int?
    public let supportedModels: [UpstreamAccountGroupModelListEntry]?
    public let supportedVendors: [String]?
    public let tags: [String]?
    public let version: String?


    public init(billingSchedule: UpstreamAccountGroupBillingSchedule? = nil, description: String? = nil, environment: Int? = nil, fallbackMode: String? = nil, groupCode: String? = nil, groupName: String? = nil, groupNameI18n: String? = nil, groupType: String? = nil, id: String? = nil, isDefault: Bool? = nil, modalities: [String]? = nil, modelBlacklist: [UpstreamAccountGroupModelListEntry]? = nil, modelWhitelist: [UpstreamAccountGroupModelListEntry]? = nil, priority: Int? = nil, routingStrategy: String? = nil, saleMultiplier: String? = nil, status: Int? = nil, supportedModels: [UpstreamAccountGroupModelListEntry]? = nil, supportedVendors: [String]? = nil, tags: [String]? = nil, version: String? = nil) {
        self.billingSchedule = billingSchedule
        self.description = description
        self.environment = environment
        self.fallbackMode = fallbackMode
        self.groupCode = groupCode
        self.groupName = groupName
        self.groupNameI18n = groupNameI18n
        self.groupType = groupType
        self.id = id
        self.isDefault = isDefault
        self.modalities = modalities
        self.modelBlacklist = modelBlacklist
        self.modelWhitelist = modelWhitelist
        self.priority = priority
        self.routingStrategy = routingStrategy
        self.saleMultiplier = saleMultiplier
        self.status = status
        self.supportedModels = supportedModels
        self.supportedVendors = supportedVendors
        self.tags = tags
        self.version = version
    }
}

public struct UpstreamAccountGroupBillingPeakWindow: Codable {
    public let daysOfWeek: [Int]?
    public let endDayOffset: Int?
    public let endTime: String?
    public let holidayOnly: Bool?
    public let startTime: String?
    public let windowCode: String?


    public init(daysOfWeek: [Int]? = nil, endDayOffset: Int? = nil, endTime: String? = nil, holidayOnly: Bool? = nil, startTime: String? = nil, windowCode: String? = nil) {
        self.daysOfWeek = daysOfWeek
        self.endDayOffset = endDayOffset
        self.endTime = endTime
        self.holidayOnly = holidayOnly
        self.startTime = startTime
        self.windowCode = windowCode
    }
}

public struct UpstreamAccountGroupBillingSchedule: Codable {
    public let holidayDates: [String]?
    public let peakWindows: [UpstreamAccountGroupBillingPeakWindow]?
    public let timeZone: String?


    public init(holidayDates: [String]? = nil, peakWindows: [UpstreamAccountGroupBillingPeakWindow]? = nil, timeZone: String? = nil) {
        self.holidayDates = holidayDates
        self.peakWindows = peakWindows
        self.timeZone = timeZone
    }
}

public struct UpstreamAccountGroupInitializationPreviewRequest: Codable {
    public let existingModels: [[String: Any]]?
    public let groupType: String?
    public let vendorCodes: [String]?


    public init(existingModels: [[String: Any]]? = nil, groupType: String? = nil, vendorCodes: [String]? = nil) {
        self.existingModels = existingModels
        self.groupType = groupType
        self.vendorCodes = vendorCodes
    }
}

public struct UpstreamAccountGroupInitializationPreviewResponse: Codable {
    public let models: [UpstreamAccountGroupModelListEntry]?
    public let vendors: [String]?


    public init(models: [UpstreamAccountGroupModelListEntry]? = nil, vendors: [String]? = nil) {
        self.models = models
        self.vendors = vendors
    }
}

public struct UpstreamAccountGroupItemResponse: Codable {
    public let item: UpstreamAccountGroup?


    public init(item: UpstreamAccountGroup? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountGroupListResponse: Codable {
    public let items: [UpstreamAccountGroup]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamAccountGroup]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountGroupMember: Codable {
    public let accountCode: String?
    public let accountId: String?
    public let accountName: String?
    public let enabled: Bool?
    public let id: String?
    public let priority: Int?
    public let routingWeight: Int?
    public let status: Int?
    public let supportedModels: [UpstreamAccountGroupModelListEntry]?


    public init(accountCode: String? = nil, accountId: String? = nil, accountName: String? = nil, enabled: Bool? = nil, id: String? = nil, priority: Int? = nil, routingWeight: Int? = nil, status: Int? = nil, supportedModels: [UpstreamAccountGroupModelListEntry]? = nil) {
        self.accountCode = accountCode
        self.accountId = accountId
        self.accountName = accountName
        self.enabled = enabled
        self.id = id
        self.priority = priority
        self.routingWeight = routingWeight
        self.status = status
        self.supportedModels = supportedModels
    }
}

public struct UpstreamAccountGroupMemberCollection: Codable {
    public let id: String?
    public let items: [UpstreamAccountGroupMember]?


    public init(id: String? = nil, items: [UpstreamAccountGroupMember]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamAccountGroupMemberCollectionResponse: Codable {
    public let item: UpstreamAccountGroupMemberCollection?


    public init(item: UpstreamAccountGroupMemberCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountGroupMemberInput: Codable {
    public let accountId: String?
    public let enabled: Bool?
    public let priority: Int?
    public let routingWeight: Int?
    public let status: Int?
    public let supportedModels: [UpstreamAccountGroupModelListEntry]?


    public init(accountId: String? = nil, enabled: Bool? = nil, priority: Int? = nil, routingWeight: Int? = nil, status: Int? = nil, supportedModels: [UpstreamAccountGroupModelListEntry]? = nil) {
        self.accountId = accountId
        self.enabled = enabled
        self.priority = priority
        self.routingWeight = routingWeight
        self.status = status
        self.supportedModels = supportedModels
    }
}

public struct UpstreamAccountGroupMemberListResponse: Codable {
    public let items: [UpstreamAccountGroupMember]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamAccountGroupMember]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountGroupModelListEntry: Codable {
    public let models: [String]?
    public let vendorCode: String?


    public init(models: [String]? = nil, vendorCode: String? = nil) {
        self.models = models
        self.vendorCode = vendorCode
    }
}

public struct UpstreamAccountGroupResourceCollection: Codable {
    public let id: String?
    public let items: [UpstreamResourceEntitlement]?


    public init(id: String? = nil, items: [UpstreamResourceEntitlement]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamAccountGroupResourceCollectionResponse: Codable {
    public let item: UpstreamAccountGroupResourceCollection?


    public init(item: UpstreamAccountGroupResourceCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountGroupResourceListResponse: Codable {
    public let items: [UpstreamResourceEntitlement]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamResourceEntitlement]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountGroupResourcePrice: Codable {
    public let accountGroupCodeSnapshot: String?
    public let accountGroupId: String?
    public let billingSchedule: UpstreamAccountGroupBillingSchedule?
    public let catalogKey: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let id: String?
    public let markupAmount: String?
    public let meterCode: String?
    public let multiplier: String?
    public let operationCode: String?
    public let priceMode: String?
    public let providerCode: String?
    public let regionCode: String?
    public let resourceType: String?
    public let status: Int?
    public let unitPriceOverride: String?
    public let uuid: String?


    public init(accountGroupCodeSnapshot: String? = nil, accountGroupId: String? = nil, billingSchedule: UpstreamAccountGroupBillingSchedule? = nil, catalogKey: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, id: String? = nil, markupAmount: String? = nil, meterCode: String? = nil, multiplier: String? = nil, operationCode: String? = nil, priceMode: String? = nil, providerCode: String? = nil, regionCode: String? = nil, resourceType: String? = nil, status: Int? = nil, unitPriceOverride: String? = nil, uuid: String? = nil) {
        self.accountGroupCodeSnapshot = accountGroupCodeSnapshot
        self.accountGroupId = accountGroupId
        self.billingSchedule = billingSchedule
        self.catalogKey = catalogKey
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.id = id
        self.markupAmount = markupAmount
        self.meterCode = meterCode
        self.multiplier = multiplier
        self.operationCode = operationCode
        self.priceMode = priceMode
        self.providerCode = providerCode
        self.regionCode = regionCode
        self.resourceType = resourceType
        self.status = status
        self.unitPriceOverride = unitPriceOverride
        self.uuid = uuid
    }
}

public struct UpstreamAccountGroupResourcePriceCollection: Codable {
    public let id: String?
    public let items: [UpstreamAccountGroupResourcePrice]?


    public init(id: String? = nil, items: [UpstreamAccountGroupResourcePrice]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamAccountGroupResourcePriceCollectionResponse: Codable {
    public let item: UpstreamAccountGroupResourcePriceCollection?


    public init(item: UpstreamAccountGroupResourcePriceCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountGroupResourcePriceInput: Codable {
    public let billingSchedule: UpstreamAccountGroupBillingSchedule?
    public let catalogKey: String?
    public let currencyCode: String?
    public let effectiveFrom: String?
    public let effectiveTo: String?
    public let id: String?
    public let markupAmount: String?
    public let meterCode: String?
    public let multiplier: String?
    public let operationCode: String?
    public let priceMode: String?
    public let providerCode: String?
    public let regionCode: String?
    public let resourceType: String?
    public let unitPriceOverride: String?


    public init(billingSchedule: UpstreamAccountGroupBillingSchedule? = nil, catalogKey: String? = nil, currencyCode: String? = nil, effectiveFrom: String? = nil, effectiveTo: String? = nil, id: String? = nil, markupAmount: String? = nil, meterCode: String? = nil, multiplier: String? = nil, operationCode: String? = nil, priceMode: String? = nil, providerCode: String? = nil, regionCode: String? = nil, resourceType: String? = nil, unitPriceOverride: String? = nil) {
        self.billingSchedule = billingSchedule
        self.catalogKey = catalogKey
        self.currencyCode = currencyCode
        self.effectiveFrom = effectiveFrom
        self.effectiveTo = effectiveTo
        self.id = id
        self.markupAmount = markupAmount
        self.meterCode = meterCode
        self.multiplier = multiplier
        self.operationCode = operationCode
        self.priceMode = priceMode
        self.providerCode = providerCode
        self.regionCode = regionCode
        self.resourceType = resourceType
        self.unitPriceOverride = unitPriceOverride
    }
}

public struct UpstreamAccountGroupResourcePriceListResponse: Codable {
    public let items: [UpstreamAccountGroupResourcePrice]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamAccountGroupResourcePrice]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountGroupRouteExplanation: Codable {
    public let accountGroupId: String?
    public let apiCode: String?
    public let apiKeyId: String?
    public let billingMeter: String?
    public let blockedReasons: [UpstreamRouteExplainIssue]?
    public let candidateCount: Int?
    public let capability: String?
    public let catalogKey: String?
    public let groupCode: String?
    public let id: String?
    public let model: String?
    public let pricingPlanCode: String?
    public let ready: Bool?
    public let resourceCode: String?
    public let selectedCandidates: [UpstreamRouteExplainCandidate]?
    public let source: String?
    public let warnings: [UpstreamRouteExplainIssue]?


    public init(accountGroupId: String? = nil, apiCode: String? = nil, apiKeyId: String? = nil, billingMeter: String? = nil, blockedReasons: [UpstreamRouteExplainIssue]? = nil, candidateCount: Int? = nil, capability: String? = nil, catalogKey: String? = nil, groupCode: String? = nil, id: String? = nil, model: String? = nil, pricingPlanCode: String? = nil, ready: Bool? = nil, resourceCode: String? = nil, selectedCandidates: [UpstreamRouteExplainCandidate]? = nil, source: String? = nil, warnings: [UpstreamRouteExplainIssue]? = nil) {
        self.accountGroupId = accountGroupId
        self.apiCode = apiCode
        self.apiKeyId = apiKeyId
        self.billingMeter = billingMeter
        self.blockedReasons = blockedReasons
        self.candidateCount = candidateCount
        self.capability = capability
        self.catalogKey = catalogKey
        self.groupCode = groupCode
        self.id = id
        self.model = model
        self.pricingPlanCode = pricingPlanCode
        self.ready = ready
        self.resourceCode = resourceCode
        self.selectedCandidates = selectedCandidates
        self.source = source
        self.warnings = warnings
    }
}

public struct UpstreamAccountGroupRouteExplanationResponse: Codable {
    public let item: UpstreamAccountGroupRouteExplanation?


    public init(item: UpstreamAccountGroupRouteExplanation? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountGroupTag: Codable {
    public let colorToken: String?
    public let id: String?
    public let labelI18n: String?
    public let sortOrder: Int?
    public let status: Int?
    public let system: Bool?
    public let tagCode: String?
    public let updatedAt: String?
    public let uuid: String?
    public let version: String?


    public init(colorToken: String? = nil, id: String? = nil, labelI18n: String? = nil, sortOrder: Int? = nil, status: Int? = nil, system: Bool? = nil, tagCode: String? = nil, updatedAt: String? = nil, uuid: String? = nil, version: String? = nil) {
        self.colorToken = colorToken
        self.id = id
        self.labelI18n = labelI18n
        self.sortOrder = sortOrder
        self.status = status
        self.system = system
        self.tagCode = tagCode
        self.updatedAt = updatedAt
        self.uuid = uuid
        self.version = version
    }
}

public struct UpstreamAccountGroupTagListResponse: Codable {
    public let items: [UpstreamAccountGroupTag]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamAccountGroupTag]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountGroupTagsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupTagsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupTagsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsExplainResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsInitializationPreviewResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsInitializeOfficialResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsMembersListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsMembersUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsPricesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsPricesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsResourcesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsResourcesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountGroupsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountItemResponse: Codable {
    public let item: UpstreamAccount?


    public init(item: UpstreamAccount? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountListResponse: Codable {
    public let items: [UpstreamAccount]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamAccount]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountResourceCollection: Codable {
    public let id: String?
    public let items: [UpstreamResourceEntitlement]?


    public init(id: String? = nil, items: [UpstreamResourceEntitlement]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamAccountResourceCollectionResponse: Codable {
    public let item: UpstreamAccountResourceCollection?


    public init(item: UpstreamAccountResourceCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountResourceListResponse: Codable {
    public let items: [UpstreamResourceEntitlement]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamResourceEntitlement]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamAccountVerification: Codable {
    public let accountId: String?
    public let credentialId: String?
    public let endpointId: String?
    public let id: String?
    public let latencyMs: String?
    public let message: String?
    public let statusCode: Int?
    public let success: Bool?
    public let supplierCode: String?
    public let verifiedAt: String?


    public init(accountId: String? = nil, credentialId: String? = nil, endpointId: String? = nil, id: String? = nil, latencyMs: String? = nil, message: String? = nil, statusCode: Int? = nil, success: Bool? = nil, supplierCode: String? = nil, verifiedAt: String? = nil) {
        self.accountId = accountId
        self.credentialId = credentialId
        self.endpointId = endpointId
        self.id = id
        self.latencyMs = latencyMs
        self.message = message
        self.statusCode = statusCode
        self.success = success
        self.supplierCode = supplierCode
        self.verifiedAt = verifiedAt
    }
}

public struct UpstreamAccountVerificationResponse: Codable {
    public let item: UpstreamAccountVerification?


    public init(item: UpstreamAccountVerification? = nil) {
        self.item = item
    }
}

public struct UpstreamAccountsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsCredentialsCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsCredentialsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsCredentialsReactivateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsCredentialsSecretsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsDiscoverModelsResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsInitializeDefaultsResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsResourcesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsResourcesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamAccountsVerifyResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamRechargeBalance: Codable {
    public let amount: String?
    public let checkedAt: String?
    public let currencyCode: String?
    public let frozen: String?
    public let unit: String?


    public init(amount: String? = nil, checkedAt: String? = nil, currencyCode: String? = nil, frozen: String? = nil, unit: String? = nil) {
        self.amount = amount
        self.checkedAt = checkedAt
        self.currencyCode = currencyCode
        self.frozen = frozen
        self.unit = unit
    }
}

public struct UpstreamRechargeOption: Codable {
    public let bonusPoints: Int?
    public let currencyCode: String?
    public let grantAmount: Int?
    public let label: String?
    public let packageId: String?
    public let points: Int?
    public let priceAmount: String?
    public let recommended: Bool?


    public init(bonusPoints: Int? = nil, currencyCode: String? = nil, grantAmount: Int? = nil, label: String? = nil, packageId: String? = nil, points: Int? = nil, priceAmount: String? = nil, recommended: Bool? = nil) {
        self.bonusPoints = bonusPoints
        self.currencyCode = currencyCode
        self.grantAmount = grantAmount
        self.label = label
        self.packageId = packageId
        self.points = points
        self.priceAmount = priceAmount
        self.recommended = recommended
    }
}

public struct UpstreamRechargeOrder: Codable {
    public let amount: String?
    public let cashierUrl: String?
    public let createdAt: String?
    public let currencyCode: String?
    public let expiresAt: String?
    public let id: String?
    public let nextAction: String?
    public let orderId: String?
    public let orderNo: String?
    public let outTradeNo: String?
    public let paidAt: String?
    public let points: Int?
    public let qrCodePayload: String?
    public let status: String?


    public init(amount: String? = nil, cashierUrl: String? = nil, createdAt: String? = nil, currencyCode: String? = nil, expiresAt: String? = nil, id: String? = nil, nextAction: String? = nil, orderId: String? = nil, orderNo: String? = nil, outTradeNo: String? = nil, paidAt: String? = nil, points: Int? = nil, qrCodePayload: String? = nil, status: String? = nil) {
        self.amount = amount
        self.cashierUrl = cashierUrl
        self.createdAt = createdAt
        self.currencyCode = currencyCode
        self.expiresAt = expiresAt
        self.id = id
        self.nextAction = nextAction
        self.orderId = orderId
        self.orderNo = orderNo
        self.outTradeNo = outTradeNo
        self.paidAt = paidAt
        self.points = points
        self.qrCodePayload = qrCodePayload
        self.status = status
    }
}

public struct UpstreamResourceCatalogItem: Codable {
    public let apiEndpointCode: String?
    public let capabilities: [String]?
    public let capability: String?
    public let displayName: String?
    public let modalityCode: String?
    public let resourceCode: String?
    public let resourceType: String?
    public let sortOrder: String?
    public let vendorCode: String?


    public init(apiEndpointCode: String? = nil, capabilities: [String]? = nil, capability: String? = nil, displayName: String? = nil, modalityCode: String? = nil, resourceCode: String? = nil, resourceType: String? = nil, sortOrder: String? = nil, vendorCode: String? = nil) {
        self.apiEndpointCode = apiEndpointCode
        self.capabilities = capabilities
        self.capability = capability
        self.displayName = displayName
        self.modalityCode = modalityCode
        self.resourceCode = resourceCode
        self.resourceType = resourceType
        self.sortOrder = sortOrder
        self.vendorCode = vendorCode
    }
}

public struct UpstreamResourceCatalogResponse: Codable {
    public let resourceGroups: [UpstreamResourceGroupCatalogItem]?
    public let resources: [UpstreamResourceCatalogItem]?


    public init(resourceGroups: [UpstreamResourceGroupCatalogItem]? = nil, resources: [UpstreamResourceCatalogItem]? = nil) {
        self.resourceGroups = resourceGroups
        self.resources = resources
    }
}

public struct UpstreamResourceCatalogRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamResourceEntitlement: Codable {
    public let grantType: String?
    public let id: String?
    public let priority: Int?
    public let resourceCode: String?
    public let resourceGroupCode: String?
    public let status: Int?


    public init(grantType: String? = nil, id: String? = nil, priority: Int? = nil, resourceCode: String? = nil, resourceGroupCode: String? = nil, status: Int? = nil) {
        self.grantType = grantType
        self.id = id
        self.priority = priority
        self.resourceCode = resourceCode
        self.resourceGroupCode = resourceGroupCode
        self.status = status
    }
}

public struct UpstreamResourceEntitlementInput: Codable {
    public let grantType: String?
    public let priority: Int?
    public let resourceCode: String?
    public let resourceGroupCode: String?
    public let status: Int?


    public init(grantType: String? = nil, priority: Int? = nil, resourceCode: String? = nil, resourceGroupCode: String? = nil, status: Int? = nil) {
        self.grantType = grantType
        self.priority = priority
        self.resourceCode = resourceCode
        self.resourceGroupCode = resourceGroupCode
        self.status = status
    }
}

public struct UpstreamResourceGroupCatalogItem: Codable {
    public let capabilities: [String]?
    public let description: String?
    public let groupCode: String?
    public let groupName: String?
    public let groupType: String?
    public let resourceCount: String?
    public let selectionMode: String?
    public let sortOrder: String?
    public let vendorCodes: [String]?


    public init(capabilities: [String]? = nil, description: String? = nil, groupCode: String? = nil, groupName: String? = nil, groupType: String? = nil, resourceCount: String? = nil, selectionMode: String? = nil, sortOrder: String? = nil, vendorCodes: [String]? = nil) {
        self.capabilities = capabilities
        self.description = description
        self.groupCode = groupCode
        self.groupName = groupName
        self.groupType = groupType
        self.resourceCount = resourceCount
        self.selectionMode = selectionMode
        self.sortOrder = sortOrder
        self.vendorCodes = vendorCodes
    }
}

public struct UpstreamRouteExplainCandidate: Codable {
    public let accountGroupCode: String?
    public let accountGroupId: String?
    public let accountId: String?
    public let apiCode: String?
    public let catalogKey: String?
    public let kind: String?
    public let pricingPlanCode: String?
    public let providerModel: String?
    public let regionCode: String?
    public let requestedModel: String?
    public let supplierCode: String?
    public let timeoutMs: String?


    public init(accountGroupCode: String? = nil, accountGroupId: String? = nil, accountId: String? = nil, apiCode: String? = nil, catalogKey: String? = nil, kind: String? = nil, pricingPlanCode: String? = nil, providerModel: String? = nil, regionCode: String? = nil, requestedModel: String? = nil, supplierCode: String? = nil, timeoutMs: String? = nil) {
        self.accountGroupCode = accountGroupCode
        self.accountGroupId = accountGroupId
        self.accountId = accountId
        self.apiCode = apiCode
        self.catalogKey = catalogKey
        self.kind = kind
        self.pricingPlanCode = pricingPlanCode
        self.providerModel = providerModel
        self.regionCode = regionCode
        self.requestedModel = requestedModel
        self.supplierCode = supplierCode
        self.timeoutMs = timeoutMs
    }
}

public struct UpstreamRouteExplainIssue: Codable {
    public let code: String?
    public let message: String?
    public let severity: String?


    public init(code: String? = nil, message: String? = nil, severity: String? = nil) {
        self.code = code
        self.message = message
        self.severity = severity
    }
}

public struct UpstreamSupplier: Codable {
    public let adapterCode: String?
    public let balanceAmount: String?
    public let balanceCurrency: String?
    public let balanceUpdatedAt: String?
    public let defaultBaseUrl: String?
    public let defaultVendorCode: String?
    public let description: String?
    public let displayName: String?
    public let docsUrl: String?
    public let environment: Int?
    public let healthStatus: Int?
    public let id: String?
    public let modelBlacklist: [UpstreamSupplierModelListEntry]?
    public let modelWhitelist: [UpstreamSupplierModelListEntry]?
    public let protocolCode: String?
    public let protocols: [LlmProtocolConfig]?
    public let regionCode: String?
    public let sortOrder: Int?
    public let status: Int?
    public let supplierCode: String?
    public let supplierName: String?
    public let supplierType: String?
    public let updatedAt: String?
    public let uuid: String?
    public let version: String?
    public let websiteUrl: String?


    public init(adapterCode: String? = nil, balanceAmount: String? = nil, balanceCurrency: String? = nil, balanceUpdatedAt: String? = nil, defaultBaseUrl: String? = nil, defaultVendorCode: String? = nil, description: String? = nil, displayName: String? = nil, docsUrl: String? = nil, environment: Int? = nil, healthStatus: Int? = nil, id: String? = nil, modelBlacklist: [UpstreamSupplierModelListEntry]? = nil, modelWhitelist: [UpstreamSupplierModelListEntry]? = nil, protocolCode: String? = nil, protocols: [LlmProtocolConfig]? = nil, regionCode: String? = nil, sortOrder: Int? = nil, status: Int? = nil, supplierCode: String? = nil, supplierName: String? = nil, supplierType: String? = nil, updatedAt: String? = nil, uuid: String? = nil, version: String? = nil, websiteUrl: String? = nil) {
        self.adapterCode = adapterCode
        self.balanceAmount = balanceAmount
        self.balanceCurrency = balanceCurrency
        self.balanceUpdatedAt = balanceUpdatedAt
        self.defaultBaseUrl = defaultBaseUrl
        self.defaultVendorCode = defaultVendorCode
        self.description = description
        self.displayName = displayName
        self.docsUrl = docsUrl
        self.environment = environment
        self.healthStatus = healthStatus
        self.id = id
        self.modelBlacklist = modelBlacklist
        self.modelWhitelist = modelWhitelist
        self.protocolCode = protocolCode
        self.protocols = protocols
        self.regionCode = regionCode
        self.sortOrder = sortOrder
        self.status = status
        self.supplierCode = supplierCode
        self.supplierName = supplierName
        self.supplierType = supplierType
        self.updatedAt = updatedAt
        self.uuid = uuid
        self.version = version
        self.websiteUrl = websiteUrl
    }
}

public struct UpstreamSupplierAuthMethod: Codable {
    public let authMethodCode: String?
    public let authMethodName: String?
    public let authType: String?
    public let configSchema: [String: String]?
    public let id: String?
    public let priority: Int?
    public let runtimeAuthConfig: [String: Any]?
    public let status: Int?


    public init(authMethodCode: String? = nil, authMethodName: String? = nil, authType: String? = nil, configSchema: [String: String]? = nil, id: String? = nil, priority: Int? = nil, runtimeAuthConfig: [String: Any]? = nil, status: Int? = nil) {
        self.authMethodCode = authMethodCode
        self.authMethodName = authMethodName
        self.authType = authType
        self.configSchema = configSchema
        self.id = id
        self.priority = priority
        self.runtimeAuthConfig = runtimeAuthConfig
        self.status = status
    }
}

public struct UpstreamSupplierAuthMethodCollection: Codable {
    public let id: String?
    public let items: [UpstreamSupplierAuthMethod]?


    public init(id: String? = nil, items: [UpstreamSupplierAuthMethod]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamSupplierAuthMethodCollectionResponse: Codable {
    public let item: UpstreamSupplierAuthMethodCollection?


    public init(item: UpstreamSupplierAuthMethodCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierAuthMethodInput: Codable {
    public let authMethodCode: String?
    public let authMethodName: String?
    public let authType: String?
    public let configSchema: [String: String]?
    public let priority: Int?
    public let runtimeAuthConfig: [String: Any]?
    public let status: Int?


    public init(authMethodCode: String? = nil, authMethodName: String? = nil, authType: String? = nil, configSchema: [String: String]? = nil, priority: Int? = nil, runtimeAuthConfig: [String: Any]? = nil, status: Int? = nil) {
        self.authMethodCode = authMethodCode
        self.authMethodName = authMethodName
        self.authType = authType
        self.configSchema = configSchema
        self.priority = priority
        self.runtimeAuthConfig = runtimeAuthConfig
        self.status = status
    }
}

public struct UpstreamSupplierAuthMethodListResponse: Codable {
    public let items: [UpstreamSupplierAuthMethod]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamSupplierAuthMethod]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamSupplierEndpoint: Codable {
    public let baseUrl: String?
    public let endpointCode: String?
    public let endpointName: String?
    public let environment: Int?
    public let healthStatus: Int?
    public let id: String?
    public let priority: Int?
    public let protocolCode: String?
    public let regionCode: String?
    public let routingWeight: Int?
    public let status: Int?
    public let timeoutMs: Int?
    public let vendorCodes: [String]?


    public init(baseUrl: String? = nil, endpointCode: String? = nil, endpointName: String? = nil, environment: Int? = nil, healthStatus: Int? = nil, id: String? = nil, priority: Int? = nil, protocolCode: String? = nil, regionCode: String? = nil, routingWeight: Int? = nil, status: Int? = nil, timeoutMs: Int? = nil, vendorCodes: [String]? = nil) {
        self.baseUrl = baseUrl
        self.endpointCode = endpointCode
        self.endpointName = endpointName
        self.environment = environment
        self.healthStatus = healthStatus
        self.id = id
        self.priority = priority
        self.protocolCode = protocolCode
        self.regionCode = regionCode
        self.routingWeight = routingWeight
        self.status = status
        self.timeoutMs = timeoutMs
        self.vendorCodes = vendorCodes
    }
}

public struct UpstreamSupplierEndpointCollection: Codable {
    public let id: String?
    public let items: [UpstreamSupplierEndpoint]?


    public init(id: String? = nil, items: [UpstreamSupplierEndpoint]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamSupplierEndpointCollectionResponse: Codable {
    public let item: UpstreamSupplierEndpointCollection?


    public init(item: UpstreamSupplierEndpointCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierEndpointInput: Codable {
    public let baseUrl: String?
    public let endpointCode: String?
    public let endpointName: String?
    public let environment: Int?
    public let priority: Int?
    public let protocolCode: String?
    public let regionCode: String?
    public let routingWeight: Int?
    public let status: Int?
    public let timeoutMs: Int?
    public let vendorCodes: [String]?


    public init(baseUrl: String? = nil, endpointCode: String? = nil, endpointName: String? = nil, environment: Int? = nil, priority: Int? = nil, protocolCode: String? = nil, regionCode: String? = nil, routingWeight: Int? = nil, status: Int? = nil, timeoutMs: Int? = nil, vendorCodes: [String]? = nil) {
        self.baseUrl = baseUrl
        self.endpointCode = endpointCode
        self.endpointName = endpointName
        self.environment = environment
        self.priority = priority
        self.protocolCode = protocolCode
        self.regionCode = regionCode
        self.routingWeight = routingWeight
        self.status = status
        self.timeoutMs = timeoutMs
        self.vendorCodes = vendorCodes
    }
}

public struct UpstreamSupplierEndpointListResponse: Codable {
    public let items: [UpstreamSupplierEndpoint]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamSupplierEndpoint]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamSupplierInitialization: Codable {
    public let created: Int?
    public let skipped: Int?
    public let total: Int?
    public let updated: Int?


    public init(created: Int? = nil, skipped: Int? = nil, total: Int? = nil, updated: Int? = nil) {
        self.created = created
        self.skipped = skipped
        self.total = total
        self.updated = updated
    }
}

public struct UpstreamSupplierInitializationResponse: Codable {
    public let item: UpstreamSupplierInitialization?


    public init(item: UpstreamSupplierInitialization? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierItemResponse: Codable {
    public let item: UpstreamSupplier?


    public init(item: UpstreamSupplier? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierListResponse: Codable {
    public let items: [UpstreamSupplier]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamSupplier]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamSupplierModelListEntry: Codable {
    public let models: [String]?
    public let vendorCode: String?


    public init(models: [String]? = nil, vendorCode: String? = nil) {
        self.models = models
        self.vendorCode = vendorCode
    }
}

public struct UpstreamSupplierRechargeOrderItemResponse: Codable {
    public let item: UpstreamRechargeOrder?


    public init(item: UpstreamRechargeOrder? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierRechargeOrderResponse: Codable {
    public let item: UpstreamRechargeOrder?


    public init(item: UpstreamRechargeOrder? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierRechargeOverview: Codable {
    public let accountCode: String?
    public let accountId: String?
    public let agreement: String?
    public let balance: UpstreamRechargeBalance?
    public let currencyCode: String?
    public let customAmountSupported: Bool?
    public let id: String?
    public let maxAmount: String?
    public let minAmount: String?
    public let options: [UpstreamRechargeOption]?
    public let pointsUnit: String?
    public let refreshedAt: String?
    public let supplierId: String?
    public let supplierName: String?
    public let supplierType: String?


    public init(accountCode: String? = nil, accountId: String? = nil, agreement: String? = nil, balance: UpstreamRechargeBalance? = nil, currencyCode: String? = nil, customAmountSupported: Bool? = nil, id: String? = nil, maxAmount: String? = nil, minAmount: String? = nil, options: [UpstreamRechargeOption]? = nil, pointsUnit: String? = nil, refreshedAt: String? = nil, supplierId: String? = nil, supplierName: String? = nil, supplierType: String? = nil) {
        self.accountCode = accountCode
        self.accountId = accountId
        self.agreement = agreement
        self.balance = balance
        self.currencyCode = currencyCode
        self.customAmountSupported = customAmountSupported
        self.id = id
        self.maxAmount = maxAmount
        self.minAmount = minAmount
        self.options = options
        self.pointsUnit = pointsUnit
        self.refreshedAt = refreshedAt
        self.supplierId = supplierId
        self.supplierName = supplierName
        self.supplierType = supplierType
    }
}

public struct UpstreamSupplierRechargeOverviewResponse: Codable {
    public let item: UpstreamSupplierRechargeOverview?


    public init(item: UpstreamSupplierRechargeOverview? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierResourceCollection: Codable {
    public let id: String?
    public let items: [UpstreamResourceEntitlement]?


    public init(id: String? = nil, items: [UpstreamResourceEntitlement]? = nil) {
        self.id = id
        self.items = items
    }
}

public struct UpstreamSupplierResourceCollectionResponse: Codable {
    public let item: UpstreamSupplierResourceCollection?


    public init(item: UpstreamSupplierResourceCollection? = nil) {
        self.item = item
    }
}

public struct UpstreamSupplierResourceListResponse: Codable {
    public let items: [UpstreamResourceEntitlement]?
    public let pageInfo: PageInfo?


    public init(items: [UpstreamResourceEntitlement]? = nil, pageInfo: PageInfo? = nil) {
        self.items = items
        self.pageInfo = pageInfo
    }
}

public struct UpstreamSuppliersAuthMethodsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersAuthMethodsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersEndpointsListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersEndpointsUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersInitializeResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersRechargeOrdersCreateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersRechargeOrdersRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersRechargeRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersResourcesListResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersResourcesUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersRetrieveResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UpstreamSuppliersUpdateResult: Codable {
    public let code: Int?
    public let data: Any?
    public let traceId: String?


    public init(code: Int? = nil, data: Any? = nil, traceId: String? = nil) {
        self.code = code
        self.data = data
        self.traceId = traceId
    }
}

public struct UsageAttributionView: Codable {
    public let applicationId: String?
    public let authorizationOrganizationId: String?
    public let authorizationOrganizationNameSnapshot: String?
    public let billingOrganizationId: String?
    public let billingOrganizationNameSnapshot: String?
    public let billingWalletId: String?
    public let commerceOrderId: String?
    public let commercePaymentId: String?
    public let commerceSubscriptionId: String?
    public let enterpriseOrderId: String?
    public let enterpriseOrderNo: String?
    public let membershipSeatAssignmentId: String?
    public let membershipSeatNo: String?
    public let membershipSubscriptionId: String?
    public let membershipSubscriptionStatus: String?
    public let reasonCode: String?
    public let resolvedAtEpochMillis: String?
    public let seatAllocationMethod: String?
    public let seatAssignedAtEpochMillis: String?
    public let seatId: String?
    public let seatNameSnapshot: String?
    public let seatPolicyId: String?
    public let seatStatus: String?
    public let snapshot: [String: String]?
    public let status: String?
    public let tenantId: String?
    public let userId: String?
    public let userNameSnapshot: String?


    public init(applicationId: String? = nil, authorizationOrganizationId: String? = nil, authorizationOrganizationNameSnapshot: String? = nil, billingOrganizationId: String? = nil, billingOrganizationNameSnapshot: String? = nil, billingWalletId: String? = nil, commerceOrderId: String? = nil, commercePaymentId: String? = nil, commerceSubscriptionId: String? = nil, enterpriseOrderId: String? = nil, enterpriseOrderNo: String? = nil, membershipSeatAssignmentId: String? = nil, membershipSeatNo: String? = nil, membershipSubscriptionId: String? = nil, membershipSubscriptionStatus: String? = nil, reasonCode: String? = nil, resolvedAtEpochMillis: String? = nil, seatAllocationMethod: String? = nil, seatAssignedAtEpochMillis: String? = nil, seatId: String? = nil, seatNameSnapshot: String? = nil, seatPolicyId: String? = nil, seatStatus: String? = nil, snapshot: [String: String]? = nil, status: String? = nil, tenantId: String? = nil, userId: String? = nil, userNameSnapshot: String? = nil) {
        self.applicationId = applicationId
        self.authorizationOrganizationId = authorizationOrganizationId
        self.authorizationOrganizationNameSnapshot = authorizationOrganizationNameSnapshot
        self.billingOrganizationId = billingOrganizationId
        self.billingOrganizationNameSnapshot = billingOrganizationNameSnapshot
        self.billingWalletId = billingWalletId
        self.commerceOrderId = commerceOrderId
        self.commercePaymentId = commercePaymentId
        self.commerceSubscriptionId = commerceSubscriptionId
        self.enterpriseOrderId = enterpriseOrderId
        self.enterpriseOrderNo = enterpriseOrderNo
        self.membershipSeatAssignmentId = membershipSeatAssignmentId
        self.membershipSeatNo = membershipSeatNo
        self.membershipSubscriptionId = membershipSubscriptionId
        self.membershipSubscriptionStatus = membershipSubscriptionStatus
        self.reasonCode = reasonCode
        self.resolvedAtEpochMillis = resolvedAtEpochMillis
        self.seatAllocationMethod = seatAllocationMethod
        self.seatAssignedAtEpochMillis = seatAssignedAtEpochMillis
        self.seatId = seatId
        self.seatNameSnapshot = seatNameSnapshot
        self.seatPolicyId = seatPolicyId
        self.seatStatus = seatStatus
        self.snapshot = snapshot
        self.status = status
        self.tenantId = tenantId
        self.userId = userId
        self.userNameSnapshot = userNameSnapshot
    }
}

public struct VerifyUpstreamAccountRequest: Codable {
    public let credentialId: String?
    public let endpointId: String?
    public let timeoutMs: Int?


    public init(credentialId: String? = nil, endpointId: String? = nil, timeoutMs: Int? = nil) {
        self.credentialId = credentialId
        self.endpointId = endpointId
        self.timeoutMs = timeoutMs
    }
}
