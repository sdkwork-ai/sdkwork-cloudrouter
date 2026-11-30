from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_runtime_region_settings_response import AdminRuntimeRegionSettingsResponse


@dataclass
class RuntimeRegionSettingsRetrieveResult:
    """Runtime region settings retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
