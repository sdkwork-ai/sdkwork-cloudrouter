from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminAnalyticsPieItem:
    """Admin analytics pie item schema exposed by Cloud Router."""
    color: str
    name: str
    value: str
