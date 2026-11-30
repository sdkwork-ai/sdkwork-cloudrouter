from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminCorsSettingsUpdateRequest:
    """Replaces the defaults and the selected environment override."""
    defaults: Dict[str, Any]
    clear_environment_override: Optional[bool] = None
    environment: Optional[str] = None
    environment_override: Optional[Dict[str, Any]] = None
    expected_version: Optional[str] = None
