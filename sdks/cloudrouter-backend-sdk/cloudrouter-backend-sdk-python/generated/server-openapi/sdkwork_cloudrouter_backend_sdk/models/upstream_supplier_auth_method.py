from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamSupplierAuthMethod:
    """Upstream supplier auth method schema exposed by Cloud Router."""
    auth_method_code: str
    auth_method_name: str
    auth_type: str
    config_schema: Dict[str, str]
    id: str
    priority: int
    runtime_auth_config: Dict[str, Any]
    status: int
