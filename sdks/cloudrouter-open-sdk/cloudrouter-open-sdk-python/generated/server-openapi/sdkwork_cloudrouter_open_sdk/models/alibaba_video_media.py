from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AlibabaVideoMedia:
    """HappyWan media entry. Reference media are counted per type in array order, so the first `reference_image` is `图1`, the first `reference_video` is `视频1`, and the first `reference_audio` is `音频1`."""
    type: str
    url: str
