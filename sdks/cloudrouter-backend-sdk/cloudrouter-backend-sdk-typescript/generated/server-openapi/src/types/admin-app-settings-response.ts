import type { JsonValue } from './json-value';
import type { MediaResource } from './media-resource';

/** AdminAppSettingsResponse contract. */
export interface AdminAppSettingsResponse {
  /** accentColor field on AdminAppSettingsResponse. */
  accentColor: string;
  /** Admin module navigation document authored from site settings. */
  adminModules: { modules: ({ enabled: boolean; id: 'home' | 'iam' | 'rtc' | 'tradeCenter' | 'notifyCenter' | 'membershipCenter' | 'communityCenter' | 'courseCenter' | 'rechargeCenter' | 'marketingCenter' | 'partnerCenter' | 'paymentCenter' | 'storageCenter' | 'operations'; visible: boolean; })[]; version: number; };
  /** brandColor field on AdminAppSettingsResponse. */
  brandColor: string;
  /** Community group qr code field on admin app settings response. */
  communityGroupQrCode?: MediaResource;
  /** communityGroupQrCodeEnabled field on AdminAppSettingsResponse. */
  communityGroupQrCodeEnabled?: boolean;
  /** customCss field on AdminAppSettingsResponse. */
  customCss: string;
  /** description field on AdminAppSettingsResponse. */
  description: string;
  /** descriptionI18n field on AdminAppSettingsResponse. */
  descriptionI18n: Record<string, string>;
  /** docsUrl field on AdminAppSettingsResponse. */
  docsUrl: string;
  /** Douyin qr code field on admin app settings response. */
  douyinQrCode?: MediaResource;
  /** douyinQrCodeEnabled field on AdminAppSettingsResponse. */
  douyinQrCodeEnabled?: boolean;
  /** downloads field on AdminAppSettingsResponse. */
  downloads: Record<string, JsonValue>;
  /** Favicon field on admin app settings response. */
  favicon: MediaResource;
  /** footerBrandEnabled field on AdminAppSettingsResponse. */
  footerBrandEnabled?: boolean;
  /** footerCompanyLinksEnabled field on AdminAppSettingsResponse. */
  footerCompanyLinksEnabled?: boolean;
  /** footerCopyright field on AdminAppSettingsResponse. */
  footerCopyright: string;
  /** footerCopyrightI18n field on AdminAppSettingsResponse. */
  footerCopyrightI18n: Record<string, string>;
  /** footerLegalEnabled field on AdminAppSettingsResponse. */
  footerLegalEnabled?: boolean;
  /** footerNewsletterEnabled field on AdminAppSettingsResponse. */
  footerNewsletterEnabled?: boolean;
  /** footerProductLinksEnabled field on AdminAppSettingsResponse. */
  footerProductLinksEnabled?: boolean;
  /** footerQrCodesEnabled field on AdminAppSettingsResponse. */
  footerQrCodesEnabled?: boolean;
  /** footerResourceLinksEnabled field on AdminAppSettingsResponse. */
  footerResourceLinksEnabled?: boolean;
  /** footerSocialBilibiliEnabled field on AdminAppSettingsResponse. */
  footerSocialBilibiliEnabled?: boolean;
  /** footerSocialBilibiliUrl field on AdminAppSettingsResponse. */
  footerSocialBilibiliUrl?: string;
  /** footerSocialDiscordEnabled field on AdminAppSettingsResponse. */
  footerSocialDiscordEnabled?: boolean;
  /** footerSocialDiscordUrl field on AdminAppSettingsResponse. */
  footerSocialDiscordUrl?: string;
  /** footerSocialDouyinEnabled field on AdminAppSettingsResponse. */
  footerSocialDouyinEnabled?: boolean;
  /** footerSocialDouyinUrl field on AdminAppSettingsResponse. */
  footerSocialDouyinUrl?: string;
  /** footerSocialEmailEnabled field on AdminAppSettingsResponse. */
  footerSocialEmailEnabled?: boolean;
  /** footerSocialEmailUrl field on AdminAppSettingsResponse. */
  footerSocialEmailUrl?: string;
  /** footerSocialEnabled field on AdminAppSettingsResponse. */
  footerSocialEnabled?: boolean;
  /** footerSocialGithubEnabled field on AdminAppSettingsResponse. */
  footerSocialGithubEnabled?: boolean;
  /** footerSocialGithubUrl field on AdminAppSettingsResponse. */
  footerSocialGithubUrl?: string;
  /** footerSocialLinkedinEnabled field on AdminAppSettingsResponse. */
  footerSocialLinkedinEnabled?: boolean;
  /** footerSocialLinkedinUrl field on AdminAppSettingsResponse. */
  footerSocialLinkedinUrl?: string;
  /** footerSocialTelegramEnabled field on AdminAppSettingsResponse. */
  footerSocialTelegramEnabled?: boolean;
  /** footerSocialTelegramUrl field on AdminAppSettingsResponse. */
  footerSocialTelegramUrl?: string;
  /** footerSocialTwitterEnabled field on AdminAppSettingsResponse. */
  footerSocialTwitterEnabled?: boolean;
  /** footerSocialTwitterUrl field on AdminAppSettingsResponse. */
  footerSocialTwitterUrl?: string;
  /** footerSocialWeiboEnabled field on AdminAppSettingsResponse. */
  footerSocialWeiboEnabled?: boolean;
  /** footerSocialWeiboUrl field on AdminAppSettingsResponse. */
  footerSocialWeiboUrl?: string;
  /** footerSocialXiaohongshuEnabled field on AdminAppSettingsResponse. */
  footerSocialXiaohongshuEnabled?: boolean;
  /** footerSocialXiaohongshuUrl field on AdminAppSettingsResponse. */
  footerSocialXiaohongshuUrl?: string;
  /** footerSocialYoutubeEnabled field on AdminAppSettingsResponse. */
  footerSocialYoutubeEnabled?: boolean;
  /** footerSocialYoutubeUrl field on AdminAppSettingsResponse. */
  footerSocialYoutubeUrl?: string;
  /** footerSocialZhihuEnabled field on AdminAppSettingsResponse. */
  footerSocialZhihuEnabled?: boolean;
  /** footerSocialZhihuUrl field on AdminAppSettingsResponse. */
  footerSocialZhihuUrl?: string;
  /** homepage field on AdminAppSettingsResponse. */
  homepage: Record<string, JsonValue>;
  /** Icon field on admin app settings response. */
  icon: MediaResource;
  /** icpRecordNumber field on AdminAppSettingsResponse. */
  icpRecordNumber: string;
  /** icpRecordUrl field on AdminAppSettingsResponse. */
  icpRecordUrl: string;
  /** Logo field on admin app settings response. */
  logo: MediaResource;
  /** Whether clients expose the membership/token-plan commerce surface for this application. */
  membershipEnabled: boolean;
  /** Official account qr code field on admin app settings response. */
  officialAccountQrCode?: MediaResource;
  /** officialAccountQrCodeEnabled field on AdminAppSettingsResponse. */
  officialAccountQrCodeEnabled?: boolean;
  /** policeRecordNumber field on AdminAppSettingsResponse. */
  policeRecordNumber: string;
  /** policeRecordUrl field on AdminAppSettingsResponse. */
  policeRecordUrl: string;
  /** privacyUrl field on AdminAppSettingsResponse. */
  privacyUrl: string;
  /** seoDescription field on AdminAppSettingsResponse. */
  seoDescription: string;
  /** seoDescriptionI18n field on AdminAppSettingsResponse. */
  seoDescriptionI18n: Record<string, string>;
  /** seoTitle field on AdminAppSettingsResponse. */
  seoTitle: string;
  /** seoTitleI18n field on AdminAppSettingsResponse. */
  seoTitleI18n: Record<string, string>;
  /** shortName field on AdminAppSettingsResponse. */
  shortName: string;
  /** shortNameI18n field on AdminAppSettingsResponse. */
  shortNameI18n: Record<string, string>;
  /** siteName field on AdminAppSettingsResponse. */
  siteName: string;
  /** siteNameI18n field on AdminAppSettingsResponse. */
  siteNameI18n: Record<string, string>;
  /** supportUrl field on AdminAppSettingsResponse. */
  supportUrl: string;
  /** termsUrl field on AdminAppSettingsResponse. */
  termsUrl: string;
  /** Video channel qr code field on admin app settings response. */
  videoChannelQrCode?: MediaResource;
  /** videoChannelQrCodeEnabled field on AdminAppSettingsResponse. */
  videoChannelQrCodeEnabled?: boolean;
}
