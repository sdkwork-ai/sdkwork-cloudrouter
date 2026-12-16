from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_runtime_settings_response import AppRuntimeSettingsResponse


@dataclass
class AppRuntimeRetrieveResult:
    """App runtime retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
