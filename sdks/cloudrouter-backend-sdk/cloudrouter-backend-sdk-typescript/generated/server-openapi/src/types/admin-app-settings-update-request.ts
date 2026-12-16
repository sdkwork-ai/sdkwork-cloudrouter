import type { JsonValue } from './json-value';
import type { MediaResource } from './media-resource';

/** AdminAppSettingsUpdateRequest contract. */
export interface AdminAppSettingsUpdateRequest {
  /** accentColor field on AdminAppSettingsUpdateRequest. */
  accentColor?: string;
  /** Admin module navigation document authored from site settings. */
  adminModules?: { modules: ({ enabled: boolean; id: 'home' | 'iam' | 'rtc' | 'tradeCenter' | 'notifyCenter' | 'membershipCenter' | 'communityCenter' | 'courseCenter' | 'rechargeCenter' | 'marketingCenter' | 'partnerCenter' | 'paymentCenter' | 'storageCenter' | 'operations'; visible: boolean; })[]; version: number; };
  /** brandColor field on AdminAppSettingsUpdateRequest. */
  brandColor?: string;
  /** Community group qr code field on admin app settings update request. */
  communityGroupQrCode?: MediaResource;
  /** communityGroupQrCodeEnabled field on AdminAppSettingsUpdateRequest. */
  communityGroupQrCodeEnabled?: boolean;
  /** customCss field on AdminAppSettingsUpdateRequest. */
  customCss?: string;
  /** description field on AdminAppSettingsUpdateRequest. */
  description?: string;
  /** descriptionI18n field on AdminAppSettingsUpdateRequest. */
  descriptionI18n?: Record<string, string>;
  /** docsUrl field on AdminAppSettingsUpdateRequest. */
  docsUrl?: string;
  /** Douyin qr code field on admin app settings update request. */
  douyinQrCode?: MediaResource;
  /** douyinQrCodeEnabled field on AdminAppSettingsUpdateRequest. */
  douyinQrCodeEnabled?: boolean;
  /** downloads field on AdminAppSettingsUpdateRequest. */
  downloads?: Record<string, JsonValue>;
  /** Favicon field on admin app settings update request. */
  favicon?: MediaResource;
  /** footerBrandEnabled field on AdminAppSettingsUpdateRequest. */
  footerBrandEnabled?: boolean;
  /** footerCompanyLinksEnabled field on AdminAppSettingsUpdateRequest. */
  footerCompanyLinksEnabled?: boolean;
  /** footerCopyright field on AdminAppSettingsUpdateRequest. */
  footerCopyright?: string;
  /** footerCopyrightI18n field on AdminAppSettingsUpdateRequest. */
  footerCopyrightI18n?: Record<string, string>;
  /** footerLegalEnabled field on AdminAppSettingsUpdateRequest. */
  footerLegalEnabled?: boolean;
  /** footerNewsletterEnabled field on AdminAppSettingsUpdateRequest. */
  footerNewsletterEnabled?: boolean;
  /** footerProductLinksEnabled field on AdminAppSettingsUpdateRequest. */
  footerProductLinksEnabled?: boolean;
  /** footerQrCodesEnabled field on AdminAppSettingsUpdateRequest. */
  footerQrCodesEnabled?: boolean;
  /** footerResourceLinksEnabled field on AdminAppSettingsUpdateRequest. */
  footerResourceLinksEnabled?: boolean;
  /** footerSocialBilibiliEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialBilibiliEnabled?: boolean;
  /** footerSocialBilibiliUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialBilibiliUrl?: string;
  /** footerSocialDiscordEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialDiscordEnabled?: boolean;
  /** footerSocialDiscordUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialDiscordUrl?: string;
  /** footerSocialDouyinEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialDouyinEnabled?: boolean;
  /** footerSocialDouyinUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialDouyinUrl?: string;
  /** footerSocialEmailEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialEmailEnabled?: boolean;
  /** footerSocialEmailUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialEmailUrl?: string;
  /** footerSocialEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialEnabled?: boolean;
  /** footerSocialGithubEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialGithubEnabled?: boolean;
  /** footerSocialGithubUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialGithubUrl?: string;
  /** footerSocialLinkedinEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialLinkedinEnabled?: boolean;
  /** footerSocialLinkedinUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialLinkedinUrl?: string;
  /** footerSocialTelegramEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialTelegramEnabled?: boolean;
  /** footerSocialTelegramUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialTelegramUrl?: string;
  /** footerSocialTwitterEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialTwitterEnabled?: boolean;
  /** footerSocialTwitterUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialTwitterUrl?: string;
  /** footerSocialWeiboEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialWeiboEnabled?: boolean;
  /** footerSocialWeiboUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialWeiboUrl?: string;
  /** footerSocialXiaohongshuEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialXiaohongshuEnabled?: boolean;
  /** footerSocialXiaohongshuUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialXiaohongshuUrl?: string;
  /** footerSocialYoutubeEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialYoutubeEnabled?: boolean;
  /** footerSocialYoutubeUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialYoutubeUrl?: string;
  /** footerSocialZhihuEnabled field on AdminAppSettingsUpdateRequest. */
  footerSocialZhihuEnabled?: boolean;
  /** footerSocialZhihuUrl field on AdminAppSettingsUpdateRequest. */
  footerSocialZhihuUrl?: string;
  /** homepage field on AdminAppSettingsUpdateRequest. */
  homepage?: Record<string, JsonValue>;
  /** Icon field on admin app settings update request. */
  icon?: MediaResource;
  /** icpRecordNumber field on AdminAppSettingsUpdateRequest. */
  icpRecordNumber?: string;
  /** icpRecordUrl field on AdminAppSettingsUpdateRequest. */
  icpRecordUrl?: string;
  /** Logo field on admin app settings update request. */
  logo?: MediaResource;
  /** Whether clients expose the membership/token-plan commerce surface for this application. */
  membershipEnabled?: boolean;
  /** Official account qr code field on admin app settings update request. */
  officialAccountQrCode?: MediaResource;
  /** officialAccountQrCodeEnabled field on AdminAppSettingsUpdateRequest. */
  officialAccountQrCodeEnabled?: boolean;
  /** policeRecordNumber field on AdminAppSettingsUpdateRequest. */
  policeRecordNumber?: string;
  /** policeRecordUrl field on AdminAppSettingsUpdateRequest. */
  policeRecordUrl?: string;
  /** privacyUrl field on AdminAppSettingsUpdateRequest. */
  privacyUrl?: string;
  /** seoDescription field on AdminAppSettingsUpdateRequest. */
  seoDescription?: string;
  /** seoDescriptionI18n field on AdminAppSettingsUpdateRequest. */
  seoDescriptionI18n?: Record<string, string>;
  /** seoTitle field on AdminAppSettingsUpdateRequest. */
  seoTitle?: string;
  /** seoTitleI18n field on AdminAppSettingsUpdateRequest. */
  seoTitleI18n?: Record<string, string>;
  /** shortName field on AdminAppSettingsUpdateRequest. */
  shortName?: string;
  /** shortNameI18n field on AdminAppSettingsUpdateRequest. */
  shortNameI18n?: Record<string, string>;
  /** siteName field on AdminAppSettingsUpdateRequest. */
  siteName?: string;
  /** siteNameI18n field on AdminAppSettingsUpdateRequest. */
  siteNameI18n?: Record<string, string>;
  /** supportUrl field on AdminAppSettingsUpdateRequest. */
  supportUrl?: string;
  /** termsUrl field on AdminAppSettingsUpdateRequest. */
  termsUrl?: string;
  /** Video channel qr code field on admin app settings update request. */
  videoChannelQrCode?: MediaResource;
  /** videoChannelQrCodeEnabled field on AdminAppSettingsUpdateRequest. */
  videoChannelQrCodeEnabled?: boolean;
}
