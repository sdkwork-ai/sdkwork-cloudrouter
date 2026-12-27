from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .default_upstream_account_initialization_item import DefaultUpstreamAccountInitializationItem


@dataclass
class DefaultUpstreamAccountsInitialization:
    """Default upstream accounts initialization schema exposed by Cloud Router."""
    accounts_created: int
    accounts_skipped: int
    groups_created: int
    groups_skipped: int
    items: List[DefaultUpstreamAccountInitializationItem]
    locale: str
    suppliers_created: int
    suppliers_skipped: int
    suppliers_total: int
    suppliers_updated: int
