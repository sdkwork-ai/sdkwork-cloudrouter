from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_auth_invite_code_policy_update_request import AdminAuthInviteCodePolicyUpdateRequest


@dataclass
class AdminAuthSettingsUpdateRequest:
    """AdminAuthSettingsUpdateRequest contract."""
    account_scope_policy: Optional[Dict[str, Any]] = None
    invite_code_policy: Optional[AdminAuthInviteCodePolicyUpdateRequest] = None
    left_rail_mode: Optional[str] = None
    login_methods: Optional[List[str]] = None
    oauth_login_enabled: Optional[bool] = None
    oauth_providers: Optional[List[str]] = None
    oauth_region: Optional[str] = None
    qr_login_enabled: Optional[bool] = None
    qr_login_type: Optional[str] = None
    recovery_methods: Optional[List[str]] = None
    register_methods: Optional[List[str]] = None
    session_ttl_days: Optional[int] = None
    verification_policy: Optional[Dict[str, str]] = None
    wechat: Optional[Dict[str, str]] = None
