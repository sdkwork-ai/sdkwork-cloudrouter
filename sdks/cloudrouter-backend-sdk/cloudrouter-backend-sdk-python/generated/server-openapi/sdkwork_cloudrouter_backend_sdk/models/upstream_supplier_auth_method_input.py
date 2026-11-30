from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamSupplierAuthMethodInput:
    """Upstream supplier auth method input schema exposed by Cloud Router."""
    auth_method_code: str
    auth_method_name: str
    auth_type: str
    config_schema: Dict[str, str]
    runtime_auth_config: Dict[str, Any]
    priority: Optional[int] = None
    status: Optional[int] = None
