from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .runtime_artifact_item import RuntimeArtifactItem


@dataclass
class RuntimeArtifactListResponse:
    """Runtime artifact list response schema exposed by Cloud Router."""
    items: List[RuntimeArtifactItem]
    page_info: PageInfo
