from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRuntimeRegionSettingsUpdateRequest:
    """AdminRuntimeRegionSettingsUpdateRequest contract."""
    current_region_code: str
    current_region_name: str
    remark: str
