from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_credential import UpstreamAccountCredential


@dataclass
class UpstreamAccountCredentialItemResponse:
    """Upstream account credential item response schema exposed by Cloud Router."""
    item: UpstreamAccountCredential
