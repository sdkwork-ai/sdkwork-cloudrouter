from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionCapabilityCounts:
    """Number of enabled items per capability type; useful for the list badges without walking the item array."""
    agent: str
    mcp: str
    plugin: str
    skill: str
