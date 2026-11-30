from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_resource_collection import UpstreamAccountGroupResourceCollection


@dataclass
class UpstreamAccountGroupResourceCollectionResponse:
    """Upstream account group resource collection response schema exposed by Cloud Router."""
    item: UpstreamAccountGroupResourceCollection
