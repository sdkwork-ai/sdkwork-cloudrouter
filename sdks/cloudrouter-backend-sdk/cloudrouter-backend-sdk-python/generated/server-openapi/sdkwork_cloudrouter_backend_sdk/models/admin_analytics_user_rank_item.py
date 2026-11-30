from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_analytics_pie_item import AdminAnalyticsPieItem


@dataclass
class AdminAnalyticsUserRankItem:
    """Admin analytics user rank item schema exposed by Cloud Router."""
    model_distribution: List[AdminAnalyticsPieItem]
    points: str
    rank: int
    request_count: str
    total_tokens: str
    user_id: str
    user_name: str
    email: Optional[str] = None
