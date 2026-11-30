use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// AdminSiteSettingsResponse contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminSiteSettingsResponse {
    /// accentColor field on AdminSiteSettingsResponse.
    #[serde(rename = "accentColor")]
    pub accent_color: String,

    /// Admin module navigation document authored from site settings.
    #[serde(rename = "adminModules")]
    pub admin_modules: serde_json::Value,

    /// brandColor field on AdminSiteSettingsResponse.
    #[serde(rename = "brandColor")]
    pub brand_color: String,

    /// Community group qr code field on admin site settings response.
    #[serde(rename = "communityGroupQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code: Option<MediaResource>,

    /// communityGroupQrCodeEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "communityGroupQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code_enabled: Option<bool>,

    /// customCss field on AdminSiteSettingsResponse.
    #[serde(rename = "customCss")]
    pub custom_css: String,

    /// description field on AdminSiteSettingsResponse.
    pub description: String,

    /// descriptionI18n field on AdminSiteSettingsResponse.
    #[serde(rename = "descriptionI18n")]
    pub description_i18n: std::collections::HashMap<String, String>,

    /// docsUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "docsUrl")]
    pub docs_url: String,

    /// Douyin qr code field on admin site settings response.
    #[serde(rename = "douyinQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code: Option<MediaResource>,

    /// douyinQrCodeEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "douyinQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code_enabled: Option<bool>,

    /// downloads field on AdminSiteSettingsResponse.
    pub downloads: std::collections::HashMap<String, String>,

    /// Favicon field on admin site settings response.
    pub favicon: MediaResource,

    /// footerBrandEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerBrandEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_brand_enabled: Option<bool>,

    /// footerCompanyLinksEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerCompanyLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_company_links_enabled: Option<bool>,

    /// footerCopyright field on AdminSiteSettingsResponse.
    #[serde(rename = "footerCopyright")]
    pub footer_copyright: String,

    /// footerCopyrightI18n field on AdminSiteSettingsResponse.
    #[serde(rename = "footerCopyrightI18n")]
    pub footer_copyright_i18n: std::collections::HashMap<String, String>,

    /// footerLegalEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerLegalEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_legal_enabled: Option<bool>,

    /// footerNewsletterEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerNewsletterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_newsletter_enabled: Option<bool>,

    /// footerProductLinksEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerProductLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_product_links_enabled: Option<bool>,

    /// footerQrCodesEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerQrCodesEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_qr_codes_enabled: Option<bool>,

    /// footerResourceLinksEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerResourceLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_resource_links_enabled: Option<bool>,

    /// footerSocialBilibiliEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialBilibiliEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_enabled: Option<bool>,

    /// footerSocialBilibiliUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialBilibiliUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_url: Option<String>,

    /// footerSocialDiscordEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialDiscordEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_enabled: Option<bool>,

    /// footerSocialDiscordUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialDiscordUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_url: Option<String>,

    /// footerSocialDouyinEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialDouyinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_enabled: Option<bool>,

    /// footerSocialDouyinUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialDouyinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_url: Option<String>,

    /// footerSocialEmailEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialEmailEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_enabled: Option<bool>,

    /// footerSocialEmailUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialEmailUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_url: Option<String>,

    /// footerSocialEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_enabled: Option<bool>,

    /// footerSocialGithubEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialGithubEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_enabled: Option<bool>,

    /// footerSocialGithubUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialGithubUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_url: Option<String>,

    /// footerSocialLinkedinEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialLinkedinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_enabled: Option<bool>,

    /// footerSocialLinkedinUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialLinkedinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_url: Option<String>,

    /// footerSocialTelegramEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialTelegramEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_enabled: Option<bool>,

    /// footerSocialTelegramUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialTelegramUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_url: Option<String>,

    /// footerSocialTwitterEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialTwitterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_enabled: Option<bool>,

    /// footerSocialTwitterUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialTwitterUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_url: Option<String>,

    /// footerSocialWeiboEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialWeiboEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_enabled: Option<bool>,

    /// footerSocialWeiboUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialWeiboUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_url: Option<String>,

    /// footerSocialXiaohongshuEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialXiaohongshuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_enabled: Option<bool>,

    /// footerSocialXiaohongshuUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialXiaohongshuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_url: Option<String>,

    /// footerSocialYoutubeEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialYoutubeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_enabled: Option<bool>,

    /// footerSocialYoutubeUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialYoutubeUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_url: Option<String>,

    /// footerSocialZhihuEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialZhihuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_enabled: Option<bool>,

    /// footerSocialZhihuUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "footerSocialZhihuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_url: Option<String>,

    /// homepage field on AdminSiteSettingsResponse.
    pub homepage: std::collections::HashMap<String, String>,

    /// Icon field on admin site settings response.
    pub icon: MediaResource,

    /// icpRecordNumber field on AdminSiteSettingsResponse.
    #[serde(rename = "icpRecordNumber")]
    pub icp_record_number: String,

    /// icpRecordUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "icpRecordUrl")]
    pub icp_record_url: String,

    /// Logo field on admin site settings response.
    pub logo: MediaResource,

    /// Official account qr code field on admin site settings response.
    #[serde(rename = "officialAccountQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code: Option<MediaResource>,

    /// officialAccountQrCodeEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "officialAccountQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code_enabled: Option<bool>,

    /// policeRecordNumber field on AdminSiteSettingsResponse.
    #[serde(rename = "policeRecordNumber")]
    pub police_record_number: String,

    /// policeRecordUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "policeRecordUrl")]
    pub police_record_url: String,

    /// privacyUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "privacyUrl")]
    pub privacy_url: String,

    /// seoDescription field on AdminSiteSettingsResponse.
    #[serde(rename = "seoDescription")]
    pub seo_description: String,

    /// seoDescriptionI18n field on AdminSiteSettingsResponse.
    #[serde(rename = "seoDescriptionI18n")]
    pub seo_description_i18n: std::collections::HashMap<String, String>,

    /// seoTitle field on AdminSiteSettingsResponse.
    #[serde(rename = "seoTitle")]
    pub seo_title: String,

    /// seoTitleI18n field on AdminSiteSettingsResponse.
    #[serde(rename = "seoTitleI18n")]
    pub seo_title_i18n: std::collections::HashMap<String, String>,

    /// shortName field on AdminSiteSettingsResponse.
    #[serde(rename = "shortName")]
    pub short_name: String,

    /// shortNameI18n field on AdminSiteSettingsResponse.
    #[serde(rename = "shortNameI18n")]
    pub short_name_i18n: std::collections::HashMap<String, String>,

    /// siteName field on AdminSiteSettingsResponse.
    #[serde(rename = "siteName")]
    pub site_name: String,

    /// siteNameI18n field on AdminSiteSettingsResponse.
    #[serde(rename = "siteNameI18n")]
    pub site_name_i18n: std::collections::HashMap<String, String>,

    /// supportUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "supportUrl")]
    pub support_url: String,

    /// termsUrl field on AdminSiteSettingsResponse.
    #[serde(rename = "termsUrl")]
    pub terms_url: String,

    /// Video channel qr code field on admin site settings response.
    #[serde(rename = "videoChannelQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code: Option<MediaResource>,

    /// videoChannelQrCodeEnabled field on AdminSiteSettingsResponse.
    #[serde(rename = "videoChannelQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code_enabled: Option<bool>,
}
