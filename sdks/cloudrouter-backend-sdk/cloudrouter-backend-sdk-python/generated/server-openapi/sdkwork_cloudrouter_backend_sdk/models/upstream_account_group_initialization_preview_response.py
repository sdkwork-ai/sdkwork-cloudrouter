from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_model_list_entry import UpstreamAccountGroupModelListEntry


@dataclass
class UpstreamAccountGroupInitializationPreviewResponse:
    """Upstream account group initialization preview response schema exposed by Cloud Router."""
    models: List[UpstreamAccountGroupModelListEntry]
    vendors: List[str]
