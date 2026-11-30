from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminAuthInviteCodePolicyUpdateRequest:
    login_required: Optional[bool] = None
    register_required: Optional[bool] = None
