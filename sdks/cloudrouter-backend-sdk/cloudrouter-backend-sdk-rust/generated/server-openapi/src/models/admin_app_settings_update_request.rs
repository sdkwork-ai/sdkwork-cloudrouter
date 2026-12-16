use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// AdminAppSettingsUpdateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAppSettingsUpdateRequest {
    /// accentColor field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "accentColor")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub accent_color: Option<String>,

    /// Admin module navigation document authored from site settings.
    #[serde(rename = "adminModules")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub admin_modules: Option<serde_json::Value>,

    /// brandColor field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "brandColor")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub brand_color: Option<String>,

    /// Community group qr code field on admin app settings update request.
    #[serde(rename = "communityGroupQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code: Option<MediaResource>,

    /// communityGroupQrCodeEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "communityGroupQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub community_group_qr_code_enabled: Option<bool>,

    /// customCss field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "customCss")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub custom_css: Option<String>,

    /// description field on AdminAppSettingsUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// descriptionI18n field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "descriptionI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description_i18n: Option<std::collections::HashMap<String, String>>,

    /// docsUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "docsUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub docs_url: Option<String>,

    /// Douyin qr code field on admin app settings update request.
    #[serde(rename = "douyinQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code: Option<MediaResource>,

    /// douyinQrCodeEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "douyinQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub douyin_qr_code_enabled: Option<bool>,

    /// downloads field on AdminAppSettingsUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub downloads: Option<std::collections::HashMap<String, String>>,

    /// Favicon field on admin app settings update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub favicon: Option<MediaResource>,

    /// footerBrandEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerBrandEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_brand_enabled: Option<bool>,

    /// footerCompanyLinksEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerCompanyLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_company_links_enabled: Option<bool>,

    /// footerCopyright field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerCopyright")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_copyright: Option<String>,

    /// footerCopyrightI18n field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerCopyrightI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_copyright_i18n: Option<std::collections::HashMap<String, String>>,

    /// footerLegalEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerLegalEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_legal_enabled: Option<bool>,

    /// footerNewsletterEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerNewsletterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_newsletter_enabled: Option<bool>,

    /// footerProductLinksEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerProductLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_product_links_enabled: Option<bool>,

    /// footerQrCodesEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerQrCodesEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_qr_codes_enabled: Option<bool>,

    /// footerResourceLinksEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerResourceLinksEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_resource_links_enabled: Option<bool>,

    /// footerSocialBilibiliEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialBilibiliEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_enabled: Option<bool>,

    /// footerSocialBilibiliUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialBilibiliUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_bilibili_url: Option<String>,

    /// footerSocialDiscordEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialDiscordEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_enabled: Option<bool>,

    /// footerSocialDiscordUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialDiscordUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_discord_url: Option<String>,

    /// footerSocialDouyinEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialDouyinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_enabled: Option<bool>,

    /// footerSocialDouyinUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialDouyinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_douyin_url: Option<String>,

    /// footerSocialEmailEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialEmailEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_enabled: Option<bool>,

    /// footerSocialEmailUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialEmailUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_email_url: Option<String>,

    /// footerSocialEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_enabled: Option<bool>,

    /// footerSocialGithubEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialGithubEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_enabled: Option<bool>,

    /// footerSocialGithubUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialGithubUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_github_url: Option<String>,

    /// footerSocialLinkedinEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialLinkedinEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_enabled: Option<bool>,

    /// footerSocialLinkedinUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialLinkedinUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_linkedin_url: Option<String>,

    /// footerSocialTelegramEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialTelegramEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_enabled: Option<bool>,

    /// footerSocialTelegramUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialTelegramUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_telegram_url: Option<String>,

    /// footerSocialTwitterEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialTwitterEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_enabled: Option<bool>,

    /// footerSocialTwitterUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialTwitterUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_twitter_url: Option<String>,

    /// footerSocialWeiboEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialWeiboEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_enabled: Option<bool>,

    /// footerSocialWeiboUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialWeiboUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_weibo_url: Option<String>,

    /// footerSocialXiaohongshuEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialXiaohongshuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_enabled: Option<bool>,

    /// footerSocialXiaohongshuUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialXiaohongshuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_xiaohongshu_url: Option<String>,

    /// footerSocialYoutubeEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialYoutubeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_enabled: Option<bool>,

    /// footerSocialYoutubeUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialYoutubeUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_youtube_url: Option<String>,

    /// footerSocialZhihuEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialZhihuEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_enabled: Option<bool>,

    /// footerSocialZhihuUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "footerSocialZhihuUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub footer_social_zhihu_url: Option<String>,

    /// homepage field on AdminAppSettingsUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub homepage: Option<std::collections::HashMap<String, String>>,

    /// Icon field on admin app settings update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub icon: Option<MediaResource>,

    /// icpRecordNumber field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "icpRecordNumber")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub icp_record_number: Option<String>,

    /// icpRecordUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "icpRecordUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub icp_record_url: Option<String>,

    /// Logo field on admin app settings update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub logo: Option<MediaResource>,

    /// Whether clients expose the membership/token-plan commerce surface for this application.
    #[serde(rename = "membershipEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_enabled: Option<bool>,

    /// Official account qr code field on admin app settings update request.
    #[serde(rename = "officialAccountQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code: Option<MediaResource>,

    /// officialAccountQrCodeEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "officialAccountQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub official_account_qr_code_enabled: Option<bool>,

    /// policeRecordNumber field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "policeRecordNumber")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub police_record_number: Option<String>,

    /// policeRecordUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "policeRecordUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub police_record_url: Option<String>,

    /// privacyUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "privacyUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub privacy_url: Option<String>,

    /// seoDescription field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "seoDescription")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seo_description: Option<String>,

    /// seoDescriptionI18n field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "seoDescriptionI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seo_description_i18n: Option<std::collections::HashMap<String, String>>,

    /// seoTitle field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "seoTitle")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seo_title: Option<String>,

    /// seoTitleI18n field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "seoTitleI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seo_title_i18n: Option<std::collections::HashMap<String, String>>,

    /// shortName field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "shortName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub short_name: Option<String>,

    /// shortNameI18n field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "shortNameI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub short_name_i18n: Option<std::collections::HashMap<String, String>>,

    /// siteName field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "siteName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub site_name: Option<String>,

    /// siteNameI18n field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "siteNameI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub site_name_i18n: Option<std::collections::HashMap<String, String>>,

    /// supportUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "supportUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub support_url: Option<String>,

    /// termsUrl field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "termsUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub terms_url: Option<String>,

    /// Video channel qr code field on admin app settings update request.
    #[serde(rename = "videoChannelQrCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code: Option<MediaResource>,

    /// videoChannelQrCodeEnabled field on AdminAppSettingsUpdateRequest.
    #[serde(rename = "videoChannelQrCodeEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub video_channel_qr_code_enabled: Option<bool>,
}
