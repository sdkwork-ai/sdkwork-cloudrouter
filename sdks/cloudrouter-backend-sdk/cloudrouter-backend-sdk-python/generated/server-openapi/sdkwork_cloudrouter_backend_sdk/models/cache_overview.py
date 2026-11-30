from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class CacheOverview:
    """CacheOverview contract."""
    instances: List[Dict[str, str]]
    namespace_policies: List[Dict[str, str]]
    summary: Dict[str, str]
