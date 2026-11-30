from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_resource_collection import UpstreamAccountResourceCollection


@dataclass
class UpstreamAccountResourceCollectionResponse:
    """Upstream account resource collection response schema exposed by Cloud Router."""
    item: UpstreamAccountResourceCollection
