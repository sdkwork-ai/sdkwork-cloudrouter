use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// AdminAppSettingsResponse contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAppSettingsResponse {
    /// accentColor field on AdminAppSettingsResponse.
    #[serde(rename = "accentColor")]
    pub accent_color: String,

    /// Admin module navigation document authored from site settings.
    #[serde(rename = "adminModules")]
    pub admin_modules: serde_json::Value,

    /// brandColor field on AdminAppSettingsResponse.
    #[serde(rename = "brandColor")]
    pub brand_color: String,

    /// Community group qr code field on admin app settings response.
    #[serde(rename = "communityGroupQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code: Option<MediaResource>,

    /// communityGroupQrCodeEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "communityGroupQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code_enabled: Option<bool>,

    /// customCss field on AdminAppSettingsResponse.
    #[serde(rename = "customCss")]
    pub custom_css: String,

    /// description field on AdminAppSettingsResponse.
    pub description: String,

    /// descriptionI18n field on AdminAppSettingsResponse.
    #[serde(rename = "descriptionI18n")]
    pub description_i18n: std::collections::HashMap<String, String>,

    /// docsUrl field on AdminAppSettingsResponse.
    #[serde(rename = "docsUrl")]
    pub docs_url: String,

    /// Douyin qr code field on admin app settings response.
    #[serde(rename = "douyinQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code: Option<MediaResource>,

    /// douyinQrCodeEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "douyinQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code_enabled: Option<bool>,

    /// downloads field on AdminAppSettingsResponse.
    pub downloads: std::collections::HashMap<String, String>,

    /// Favicon field on admin app settings response.
    pub favicon: MediaResource,

    /// footerBrandEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerBrandEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_brand_enabled: Option<bool>,

    /// footerCompanyLinksEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerCompanyLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_company_links_enabled: Option<bool>,

    /// footerCopyright field on AdminAppSettingsResponse.
    #[serde(rename = "footerCopyright")]
    pub footer_copyright: String,

    /// footerCopyrightI18n field on AdminAppSettingsResponse.
    #[serde(rename = "footerCopyrightI18n")]
    pub footer_copyright_i18n: std::collections::HashMap<String, String>,

    /// footerLegalEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerLegalEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_legal_enabled: Option<bool>,

    /// footerNewsletterEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerNewsletterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_newsletter_enabled: Option<bool>,

    /// footerProductLinksEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerProductLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_product_links_enabled: Option<bool>,

    /// footerQrCodesEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerQrCodesEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_qr_codes_enabled: Option<bool>,

    /// footerResourceLinksEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerResourceLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_resource_links_enabled: Option<bool>,

    /// footerSocialBilibiliEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialBilibiliEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_enabled: Option<bool>,

    /// footerSocialBilibiliUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialBilibiliUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_url: Option<String>,

    /// footerSocialDiscordEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialDiscordEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_enabled: Option<bool>,

    /// footerSocialDiscordUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialDiscordUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_url: Option<String>,

    /// footerSocialDouyinEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialDouyinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_enabled: Option<bool>,

    /// footerSocialDouyinUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialDouyinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_url: Option<String>,

    /// footerSocialEmailEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialEmailEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_enabled: Option<bool>,

    /// footerSocialEmailUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialEmailUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_url: Option<String>,

    /// footerSocialEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_enabled: Option<bool>,

    /// footerSocialGithubEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialGithubEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_enabled: Option<bool>,

    /// footerSocialGithubUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialGithubUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_url: Option<String>,

    /// footerSocialLinkedinEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialLinkedinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_enabled: Option<bool>,

    /// footerSocialLinkedinUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialLinkedinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_url: Option<String>,

    /// footerSocialTelegramEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialTelegramEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_enabled: Option<bool>,

    /// footerSocialTelegramUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialTelegramUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_url: Option<String>,

    /// footerSocialTwitterEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialTwitterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_enabled: Option<bool>,

    /// footerSocialTwitterUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialTwitterUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_url: Option<String>,

    /// footerSocialWeiboEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialWeiboEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_enabled: Option<bool>,

    /// footerSocialWeiboUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialWeiboUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_url: Option<String>,

    /// footerSocialXiaohongshuEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialXiaohongshuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_enabled: Option<bool>,

    /// footerSocialXiaohongshuUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialXiaohongshuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_url: Option<String>,

    /// footerSocialYoutubeEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialYoutubeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_enabled: Option<bool>,

    /// footerSocialYoutubeUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialYoutubeUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_url: Option<String>,

    /// footerSocialZhihuEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialZhihuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_enabled: Option<bool>,

    /// footerSocialZhihuUrl field on AdminAppSettingsResponse.
    #[serde(rename = "footerSocialZhihuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_url: Option<String>,

    /// homepage field on AdminAppSettingsResponse.
    pub homepage: std::collections::HashMap<String, String>,

    /// Icon field on admin app settings response.
    pub icon: MediaResource,

    /// icpRecordNumber field on AdminAppSettingsResponse.
    #[serde(rename = "icpRecordNumber")]
    pub icp_record_number: String,

    /// icpRecordUrl field on AdminAppSettingsResponse.
    #[serde(rename = "icpRecordUrl")]
    pub icp_record_url: String,

    /// Logo field on admin app settings response.
    pub logo: MediaResource,

    /// Whether clients expose the membership/token-plan commerce surface for this application.
    #[serde(rename = "membershipEnabled")]
    pub membership_enabled: bool,

    /// Official account qr code field on admin app settings response.
    #[serde(rename = "officialAccountQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code: Option<MediaResource>,

    /// officialAccountQrCodeEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "officialAccountQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code_enabled: Option<bool>,

    /// policeRecordNumber field on AdminAppSettingsResponse.
    #[serde(rename = "policeRecordNumber")]
    pub police_record_number: String,

    /// policeRecordUrl field on AdminAppSettingsResponse.
    #[serde(rename = "policeRecordUrl")]
    pub police_record_url: String,

    /// privacyUrl field on AdminAppSettingsResponse.
    #[serde(rename = "privacyUrl")]
    pub privacy_url: String,

    /// seoDescription field on AdminAppSettingsResponse.
    #[serde(rename = "seoDescription")]
    pub seo_description: String,

    /// seoDescriptionI18n field on AdminAppSettingsResponse.
    #[serde(rename = "seoDescriptionI18n")]
    pub seo_description_i18n: std::collections::HashMap<String, String>,

    /// seoTitle field on AdminAppSettingsResponse.
    #[serde(rename = "seoTitle")]
    pub seo_title: String,

    /// seoTitleI18n field on AdminAppSettingsResponse.
    #[serde(rename = "seoTitleI18n")]
    pub seo_title_i18n: std::collections::HashMap<String, String>,

    /// shortName field on AdminAppSettingsResponse.
    #[serde(rename = "shortName")]
    pub short_name: String,

    /// shortNameI18n field on AdminAppSettingsResponse.
    #[serde(rename = "shortNameI18n")]
    pub short_name_i18n: std::collections::HashMap<String, String>,

    /// siteName field on AdminAppSettingsResponse.
    #[serde(rename = "siteName")]
    pub site_name: String,

    /// siteNameI18n field on AdminAppSettingsResponse.
    #[serde(rename = "siteNameI18n")]
    pub site_name_i18n: std::collections::HashMap<String, String>,

    /// supportUrl field on AdminAppSettingsResponse.
    #[serde(rename = "supportUrl")]
    pub support_url: String,

    /// termsUrl field on AdminAppSettingsResponse.
    #[serde(rename = "termsUrl")]
    pub terms_url: String,

    /// Video channel qr code field on admin app settings response.
    #[serde(rename = "videoChannelQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code: Option<MediaResource>,

    /// videoChannelQrCodeEnabled field on AdminAppSettingsResponse.
    #[serde(rename = "videoChannelQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code_enabled: Option<bool>,
}
