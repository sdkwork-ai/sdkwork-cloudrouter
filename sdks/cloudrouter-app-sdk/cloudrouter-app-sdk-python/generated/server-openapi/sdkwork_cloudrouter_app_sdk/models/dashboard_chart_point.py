from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DashboardChartPoint:
    """Dashboard chart point schema exposed by Cloud Router."""
    audio_whisper: float
    audio_whisper_cost: float
    image_midjourney_dall_e: float
    image_midjourney_dall_e_cost: float
    llm_text: float
    llm_text_cost: float
    music_suno: float
    music_suno_cost: float
    time: str
    video_runway_sora: float
    video_runway_sora_cost: float
