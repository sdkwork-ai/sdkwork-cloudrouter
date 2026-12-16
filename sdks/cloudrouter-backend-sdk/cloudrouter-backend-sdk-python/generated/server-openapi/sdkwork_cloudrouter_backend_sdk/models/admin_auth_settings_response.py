from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_auth_invite_code_policy import AdminAuthInviteCodePolicy


@dataclass
class AdminAuthSettingsResponse:
    """AdminAuthSettingsResponse contract."""
    account_scope_policy: Dict[str, Any]
    invite_code_policy: AdminAuthInviteCodePolicy
    left_rail_mode: str
    login_methods: List[str]
    oauth_login_enabled: bool
    oauth_providers: List[str]
    oauth_region: str
    qr_login_enabled: bool
    qr_login_type: str
    recovery_methods: List[str]
    register_methods: List[str]
    session_ttl_days: int
    session_ttl_days_max: int
    verification_policy: Dict[str, str]
    wechat: Dict[str, str]
