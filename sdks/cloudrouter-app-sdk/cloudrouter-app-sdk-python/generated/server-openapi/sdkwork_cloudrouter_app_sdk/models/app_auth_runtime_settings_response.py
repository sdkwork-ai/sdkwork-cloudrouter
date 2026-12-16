from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppAuthRuntimeSettingsResponse:
    """App auth runtime settings response schema exposed by Cloud Router."""
    invite_code_policy: Dict[str, Any]
    left_rail_mode: str
    login_methods: List[str]
    oauth_login_enabled: bool
    oauth_providers: List[str]
    oauth_region: str
    qr_login_enabled: bool
    qr_login_type: str
    recovery_methods: List[str]
    register_methods: List[str]
    verification_policy: Dict[str, Any]
    account_scope_policy: Optional[Dict[str, Any]] = None
