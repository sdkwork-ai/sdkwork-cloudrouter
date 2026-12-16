from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .media_resource import MediaResource


@dataclass
class AppRuntimeSettingsResponse:
    """App runtime settings response schema exposed by Cloud Router."""
    accent_color: str
    admin_modules: Dict[str, Any]
    brand_color: str
    custom_css: str
    description: str
    description_i18n: Dict[str, str]
    docs_url: str
    downloads: Dict[str, str]
    favicon: MediaResource
    footer_copyright: str
    footer_copyright_i18n: Dict[str, str]
    homepage: Dict[str, str]
    icon: MediaResource
    icp_record_number: str
    icp_record_url: str
    logo: MediaResource
    membership_enabled: bool
    police_record_number: str
    police_record_url: str
    privacy_url: str
    seo_description: str
    seo_description_i18n: Dict[str, str]
    seo_title: str
    seo_title_i18n: Dict[str, str]
    short_name: str
    short_name_i18n: Dict[str, str]
    site_name: str
    site_name_i18n: Dict[str, str]
    support_url: str
    terms_url: str
    community_group_qr_code: Optional[MediaResource] = None
    community_group_qr_code_enabled: Optional[bool] = None
    douyin_qr_code: Optional[MediaResource] = None
    douyin_qr_code_enabled: Optional[bool] = None
    footer_brand_enabled: Optional[bool] = None
    footer_company_links_enabled: Optional[bool] = None
    footer_legal_enabled: Optional[bool] = None
    footer_newsletter_enabled: Optional[bool] = None
    footer_product_links_enabled: Optional[bool] = None
    footer_qr_codes_enabled: Optional[bool] = None
    footer_resource_links_enabled: Optional[bool] = None
    footer_social_bilibili_enabled: Optional[bool] = None
    footer_social_bilibili_url: Optional[str] = None
    footer_social_discord_enabled: Optional[bool] = None
    footer_social_discord_url: Optional[str] = None
    footer_social_douyin_enabled: Optional[bool] = None
    footer_social_douyin_url: Optional[str] = None
    footer_social_email_enabled: Optional[bool] = None
    footer_social_email_url: Optional[str] = None
    footer_social_enabled: Optional[bool] = None
    footer_social_github_enabled: Optional[bool] = None
    footer_social_github_url: Optional[str] = None
    footer_social_linkedin_enabled: Optional[bool] = None
    footer_social_linkedin_url: Optional[str] = None
    footer_social_telegram_enabled: Optional[bool] = None
    footer_social_telegram_url: Optional[str] = None
    footer_social_twitter_enabled: Optional[bool] = None
    footer_social_twitter_url: Optional[str] = None
    footer_social_weibo_enabled: Optional[bool] = None
    footer_social_weibo_url: Optional[str] = None
    footer_social_xiaohongshu_enabled: Optional[bool] = None
    footer_social_xiaohongshu_url: Optional[str] = None
    footer_social_youtube_enabled: Optional[bool] = None
    footer_social_youtube_url: Optional[str] = None
    footer_social_zhihu_enabled: Optional[bool] = None
    footer_social_zhihu_url: Optional[str] = None
    official_account_qr_code: Optional[MediaResource] = None
    official_account_qr_code_enabled: Optional[bool] = None
    video_channel_qr_code: Optional[MediaResource] = None
    video_channel_qr_code_enabled: Optional[bool] = None
