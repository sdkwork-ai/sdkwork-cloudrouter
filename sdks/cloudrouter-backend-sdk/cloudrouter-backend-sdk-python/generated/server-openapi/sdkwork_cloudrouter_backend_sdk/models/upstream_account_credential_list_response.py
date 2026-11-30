from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_account_credential import UpstreamAccountCredential


@dataclass
class UpstreamAccountCredentialListResponse:
    """Upstream account credential list response schema exposed by Cloud Router."""
    items: List[UpstreamAccountCredential]
    page_info: PageInfo
