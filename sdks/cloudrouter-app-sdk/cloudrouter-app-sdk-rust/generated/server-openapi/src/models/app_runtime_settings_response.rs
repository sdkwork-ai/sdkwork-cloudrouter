use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// App runtime settings response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRuntimeSettingsResponse {
    /// Accent color field on app runtime settings response.
    #[serde(rename = "accentColor")]
    pub accent_color: String,

    /// Admin module navigation document authored from site settings.
    #[serde(rename = "adminModules")]
    pub admin_modules: serde_json::Value,

    /// Brand color field on app runtime settings response.
    #[serde(rename = "brandColor")]
    pub brand_color: String,

    /// Community group qr code field on app runtime settings response.
    #[serde(rename = "communityGroupQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code: Option<MediaResource>,

    /// Community group qr code enabled field on app runtime settings response.
    #[serde(rename = "communityGroupQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code_enabled: Option<bool>,

    /// Custom css field on app runtime settings response.
    #[serde(rename = "customCss")]
    pub custom_css: String,

    /// Description field on app runtime settings response.
    pub description: String,

    /// Description i18n field on app runtime settings response.
    #[serde(rename = "descriptionI18n")]
    pub description_i18n: std::collections::HashMap<String, String>,

    /// Docs url field on app runtime settings response.
    #[serde(rename = "docsUrl")]
    pub docs_url: String,

    /// Douyin qr code field on app runtime settings response.
    #[serde(rename = "douyinQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code: Option<MediaResource>,

    /// Douyin qr code enabled field on app runtime settings response.
    #[serde(rename = "douyinQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code_enabled: Option<bool>,

    /// Downloads field on app runtime settings response.
    pub downloads: std::collections::HashMap<String, String>,

    /// Favicon field on app runtime settings response.
    pub favicon: MediaResource,

    /// Footer brand enabled field on app runtime settings response.
    #[serde(rename = "footerBrandEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_brand_enabled: Option<bool>,

    /// Footer company links enabled field on app runtime settings response.
    #[serde(rename = "footerCompanyLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_company_links_enabled: Option<bool>,

    /// Footer copyright field on app runtime settings response.
    #[serde(rename = "footerCopyright")]
    pub footer_copyright: String,

    /// Footer copyright i18n field on app runtime settings response.
    #[serde(rename = "footerCopyrightI18n")]
    pub footer_copyright_i18n: std::collections::HashMap<String, String>,

    /// Footer legal enabled field on app runtime settings response.
    #[serde(rename = "footerLegalEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_legal_enabled: Option<bool>,

    /// Footer newsletter enabled field on app runtime settings response.
    #[serde(rename = "footerNewsletterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_newsletter_enabled: Option<bool>,

    /// Footer product links enabled field on app runtime settings response.
    #[serde(rename = "footerProductLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_product_links_enabled: Option<bool>,

    /// Footer qr codes enabled field on app runtime settings response.
    #[serde(rename = "footerQrCodesEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_qr_codes_enabled: Option<bool>,

    /// Footer resource links enabled field on app runtime settings response.
    #[serde(rename = "footerResourceLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_resource_links_enabled: Option<bool>,

    /// Footer social bilibili enabled field on app runtime settings response.
    #[serde(rename = "footerSocialBilibiliEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_enabled: Option<bool>,

    /// Footer social bilibili url field on app runtime settings response.
    #[serde(rename = "footerSocialBilibiliUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_url: Option<String>,

    /// Footer social discord enabled field on app runtime settings response.
    #[serde(rename = "footerSocialDiscordEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_enabled: Option<bool>,

    /// Footer social discord url field on app runtime settings response.
    #[serde(rename = "footerSocialDiscordUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_url: Option<String>,

    /// Footer social douyin enabled field on app runtime settings response.
    #[serde(rename = "footerSocialDouyinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_enabled: Option<bool>,

    /// Footer social douyin url field on app runtime settings response.
    #[serde(rename = "footerSocialDouyinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_url: Option<String>,

    /// Footer social email enabled field on app runtime settings response.
    #[serde(rename = "footerSocialEmailEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_enabled: Option<bool>,

    /// Footer social email url field on app runtime settings response.
    #[serde(rename = "footerSocialEmailUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_url: Option<String>,

    /// Footer social enabled field on app runtime settings response.
    #[serde(rename = "footerSocialEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_enabled: Option<bool>,

    /// Footer social github enabled field on app runtime settings response.
    #[serde(rename = "footerSocialGithubEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_enabled: Option<bool>,

    /// Footer social github url field on app runtime settings response.
    #[serde(rename = "footerSocialGithubUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_url: Option<String>,

    /// Footer social linkedin enabled field on app runtime settings response.
    #[serde(rename = "footerSocialLinkedinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_enabled: Option<bool>,

    /// Footer social linkedin url field on app runtime settings response.
    #[serde(rename = "footerSocialLinkedinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_url: Option<String>,

    /// Footer social telegram enabled field on app runtime settings response.
    #[serde(rename = "footerSocialTelegramEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_enabled: Option<bool>,

    /// Footer social telegram url field on app runtime settings response.
    #[serde(rename = "footerSocialTelegramUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_url: Option<String>,

    /// Footer social twitter enabled field on app runtime settings response.
    #[serde(rename = "footerSocialTwitterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_enabled: Option<bool>,

    /// Footer social twitter url field on app runtime settings response.
    #[serde(rename = "footerSocialTwitterUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_url: Option<String>,

    /// Footer social weibo enabled field on app runtime settings response.
    #[serde(rename = "footerSocialWeiboEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_enabled: Option<bool>,

    /// Footer social weibo url field on app runtime settings response.
    #[serde(rename = "footerSocialWeiboUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_url: Option<String>,

    /// Footer social xiaohongshu enabled field on app runtime settings response.
    #[serde(rename = "footerSocialXiaohongshuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_enabled: Option<bool>,

    /// Footer social xiaohongshu url field on app runtime settings response.
    #[serde(rename = "footerSocialXiaohongshuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_url: Option<String>,

    /// Footer social youtube enabled field on app runtime settings response.
    #[serde(rename = "footerSocialYoutubeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_enabled: Option<bool>,

    /// Footer social youtube url field on app runtime settings response.
    #[serde(rename = "footerSocialYoutubeUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_url: Option<String>,

    /// Footer social zhihu enabled field on app runtime settings response.
    #[serde(rename = "footerSocialZhihuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_enabled: Option<bool>,

    /// Footer social zhihu url field on app runtime settings response.
    #[serde(rename = "footerSocialZhihuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_url: Option<String>,

    /// Homepage field on app runtime settings response.
    pub homepage: std::collections::HashMap<String, String>,

    /// Icon field on app runtime settings response.
    pub icon: MediaResource,

    /// Icp record number field on app runtime settings response.
    #[serde(rename = "icpRecordNumber")]
    pub icp_record_number: String,

    /// Icp record url field on app runtime settings response.
    #[serde(rename = "icpRecordUrl")]
    pub icp_record_url: String,

    /// Logo field on app runtime settings response.
    pub logo: MediaResource,

    /// Membership enabled field on app runtime settings response.
    #[serde(rename = "membershipEnabled")]
    pub membership_enabled: bool,

    /// Official account qr code field on app runtime settings response.
    #[serde(rename = "officialAccountQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code: Option<MediaResource>,

    /// Official account qr code enabled field on app runtime settings response.
    #[serde(rename = "officialAccountQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code_enabled: Option<bool>,

    /// Police record number field on app runtime settings response.
    #[serde(rename = "policeRecordNumber")]
    pub police_record_number: String,

    /// Police record url field on app runtime settings response.
    #[serde(rename = "policeRecordUrl")]
    pub police_record_url: String,

    /// Privacy url field on app runtime settings response.
    #[serde(rename = "privacyUrl")]
    pub privacy_url: String,

    /// Seo description field on app runtime settings response.
    #[serde(rename = "seoDescription")]
    pub seo_description: String,

    /// Seo description i18n field on app runtime settings response.
    #[serde(rename = "seoDescriptionI18n")]
    pub seo_description_i18n: std::collections::HashMap<String, String>,

    /// Seo title field on app runtime settings response.
    #[serde(rename = "seoTitle")]
    pub seo_title: String,

    /// Seo title i18n field on app runtime settings response.
    #[serde(rename = "seoTitleI18n")]
    pub seo_title_i18n: std::collections::HashMap<String, String>,

    /// Short name field on app runtime settings response.
    #[serde(rename = "shortName")]
    pub short_name: String,

    /// Short name i18n field on app runtime settings response.
    #[serde(rename = "shortNameI18n")]
    pub short_name_i18n: std::collections::HashMap<String, String>,

    /// Site name field on app runtime settings response.
    #[serde(rename = "siteName")]
    pub site_name: String,

    /// Site name i18n field on app runtime settings response.
    #[serde(rename = "siteNameI18n")]
    pub site_name_i18n: std::collections::HashMap<String, String>,

    /// Support url field on app runtime settings response.
    #[serde(rename = "supportUrl")]
    pub support_url: String,

    /// Terms url field on app runtime settings response.
    #[serde(rename = "termsUrl")]
    pub terms_url: String,

    /// Video channel qr code field on app runtime settings response.
    #[serde(rename = "videoChannelQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code: Option<MediaResource>,

    /// Video channel qr code enabled field on app runtime settings response.
    #[serde(rename = "videoChannelQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code_enabled: Option<bool>,
}
