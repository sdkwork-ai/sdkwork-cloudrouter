from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .media_resource import MediaResource


@dataclass
class AdminAppSettingsUpdateRequest:
    """AdminAppSettingsUpdateRequest contract."""
    accent_color: Optional[str] = None
    admin_modules: Optional[Dict[str, Any]] = None
    brand_color: Optional[str] = None
    community_group_qr_code: Optional[MediaResource] = None
    community_group_qr_code_enabled: Optional[bool] = None
    custom_css: Optional[str] = None
    description: Optional[str] = None
    description_i18n: Optional[Dict[str, str]] = None
    docs_url: Optional[str] = None
    douyin_qr_code: Optional[MediaResource] = None
    douyin_qr_code_enabled: Optional[bool] = None
    downloads: Optional[Dict[str, str]] = None
    favicon: Optional[MediaResource] = None
    footer_brand_enabled: Optional[bool] = None
    footer_company_links_enabled: Optional[bool] = None
    footer_copyright: Optional[str] = None
    footer_copyright_i18n: Optional[Dict[str, str]] = None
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
    homepage: Optional[Dict[str, str]] = None
    icon: Optional[MediaResource] = None
    icp_record_number: Optional[str] = None
    icp_record_url: Optional[str] = None
    logo: Optional[MediaResource] = None
    membership_enabled: Optional[bool] = None
    official_account_qr_code: Optional[MediaResource] = None
    official_account_qr_code_enabled: Optional[bool] = None
    police_record_number: Optional[str] = None
    police_record_url: Optional[str] = None
    privacy_url: Optional[str] = None
    seo_description: Optional[str] = None
    seo_description_i18n: Optional[Dict[str, str]] = None
    seo_title: Optional[str] = None
    seo_title_i18n: Optional[Dict[str, str]] = None
    short_name: Optional[str] = None
    short_name_i18n: Optional[Dict[str, str]] = None
    site_name: Optional[str] = None
    site_name_i18n: Optional[Dict[str, str]] = None
    support_url: Optional[str] = None
    terms_url: Optional[str] = None
    video_channel_qr_code: Optional[MediaResource] = None
    video_channel_qr_code_enabled: Optional[bool] = None
