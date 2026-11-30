from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_analytics_insight import AdminAnalyticsInsight
    from .admin_analytics_model_rankings import AdminAnalyticsModelRankings
    from .admin_analytics_pie_item import AdminAnalyticsPieItem
    from .admin_analytics_summary import AdminAnalyticsSummary
    from .admin_analytics_trend_point import AdminAnalyticsTrendPoint
    from .admin_analytics_user_rankings import AdminAnalyticsUserRankings


@dataclass
class AdminAnalyticsOverview:
    """Admin analytics overview schema exposed by Cloud Router."""
    end_time: str
    insights: List[AdminAnalyticsInsight]
    modality_distribution: List[AdminAnalyticsPieItem]
    model_distribution: List[AdminAnalyticsPieItem]
    model_rankings: AdminAnalyticsModelRankings
    ranking_size: int
    start_time: str
    summary: AdminAnalyticsSummary
    time_range: str
    trend: List[AdminAnalyticsTrendPoint]
    user_rankings: AdminAnalyticsUserRankings
