from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account import UpstreamAccount


@dataclass
class UpstreamAccountItemResponse:
    """Upstream account item response schema exposed by Cloud Router."""
    item: UpstreamAccount
