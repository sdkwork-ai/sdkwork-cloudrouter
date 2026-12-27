from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .default_upstream_accounts_initialization import DefaultUpstreamAccountsInitialization


@dataclass
class InitializeDefaultUpstreamAccountsResponse:
    """Initialize default upstream accounts response schema exposed by Cloud Router."""
    item: DefaultUpstreamAccountsInitialization
