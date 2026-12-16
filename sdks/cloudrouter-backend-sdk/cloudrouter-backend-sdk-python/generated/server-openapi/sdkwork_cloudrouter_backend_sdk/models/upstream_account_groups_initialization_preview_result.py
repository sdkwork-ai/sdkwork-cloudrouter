from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_initialization_preview_response import UpstreamAccountGroupInitializationPreviewResponse


@dataclass
class UpstreamAccountGroupsInitializationPreviewResult:
    """Upstream account groups initialization preview result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
