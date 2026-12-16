using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAppSettingsUpdateRequest
    {
        public string? AccentColor { get; set; }
        public Dictionary<string, object>? AdminModules { get; set; }
        public string? BrandColor { get; set; }
        public MediaResource? CommunityGroupQrCode { get; set; }
        public bool? CommunityGroupQrCodeEnabled { get; set; }
        public string? CustomCss { get; set; }
        public string? Description { get; set; }
        public Dictionary<string, string>? DescriptionI18n { get; set; }
        public string? DocsUrl { get; set; }
        public MediaResource? DouyinQrCode { get; set; }
        public bool? DouyinQrCodeEnabled { get; set; }
        public Dictionary<string, string>? Downloads { get; set; }
        public MediaResource? Favicon { get; set; }
        public bool? FooterBrandEnabled { get; set; }
        public bool? FooterCompanyLinksEnabled { get; set; }
        public string? FooterCopyright { get; set; }
        public Dictionary<string, string>? FooterCopyrightI18n { get; set; }
        public bool? FooterLegalEnabled { get; set; }
        public bool? FooterNewsletterEnabled { get; set; }
        public bool? FooterProductLinksEnabled { get; set; }
        public bool? FooterQrCodesEnabled { get; set; }
        public bool? FooterResourceLinksEnabled { get; set; }
        public bool? FooterSocialBilibiliEnabled { get; set; }
        public string? FooterSocialBilibiliUrl { get; set; }
        public bool? FooterSocialDiscordEnabled { get; set; }
        public string? FooterSocialDiscordUrl { get; set; }
        public bool? FooterSocialDouyinEnabled { get; set; }
        public string? FooterSocialDouyinUrl { get; set; }
        public bool? FooterSocialEmailEnabled { get; set; }
        public string? FooterSocialEmailUrl { get; set; }
        public bool? FooterSocialEnabled { get; set; }
        public bool? FooterSocialGithubEnabled { get; set; }
        public string? FooterSocialGithubUrl { get; set; }
        public bool? FooterSocialLinkedinEnabled { get; set; }
        public string? FooterSocialLinkedinUrl { get; set; }
        public bool? FooterSocialTelegramEnabled { get; set; }
        public string? FooterSocialTelegramUrl { get; set; }
        public bool? FooterSocialTwitterEnabled { get; set; }
        public string? FooterSocialTwitterUrl { get; set; }
        public bool? FooterSocialWeiboEnabled { get; set; }
        public string? FooterSocialWeiboUrl { get; set; }
        public bool? FooterSocialXiaohongshuEnabled { get; set; }
        public string? FooterSocialXiaohongshuUrl { get; set; }
        public bool? FooterSocialYoutubeEnabled { get; set; }
        public string? FooterSocialYoutubeUrl { get; set; }
        public bool? FooterSocialZhihuEnabled { get; set; }
        public string? FooterSocialZhihuUrl { get; set; }
        public Dictionary<string, string>? Homepage { get; set; }
        public MediaResource? Icon { get; set; }
        public string? IcpRecordNumber { get; set; }
        public string? IcpRecordUrl { get; set; }
        public MediaResource? Logo { get; set; }
        public bool? MembershipEnabled { get; set; }
        public MediaResource? OfficialAccountQrCode { get; set; }
        public bool? OfficialAccountQrCodeEnabled { get; set; }
        public string? PoliceRecordNumber { get; set; }
        public string? PoliceRecordUrl { get; set; }
        public string? PrivacyUrl { get; set; }
        public string? SeoDescription { get; set; }
        public Dictionary<string, string>? SeoDescriptionI18n { get; set; }
        public string? SeoTitle { get; set; }
        public Dictionary<string, string>? SeoTitleI18n { get; set; }
        public string? ShortName { get; set; }
        public Dictionary<string, string>? ShortNameI18n { get; set; }
        public string? SiteName { get; set; }
        public Dictionary<string, string>? SiteNameI18n { get; set; }
        public string? SupportUrl { get; set; }
        public string? TermsUrl { get; set; }
        public MediaResource? VideoChannelQrCode { get; set; }
        public bool? VideoChannelQrCodeEnabled { get; set; }
    }
}
