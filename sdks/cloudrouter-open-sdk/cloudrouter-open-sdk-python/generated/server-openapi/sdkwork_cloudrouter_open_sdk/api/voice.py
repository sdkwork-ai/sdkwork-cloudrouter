from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import ElevenLabsVoiceAddRequest, ElevenLabsVoiceAddResponse

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class VoiceApi:
    """voice API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_add(self, body: ElevenLabsVoiceAddRequest) -> ElevenLabsVoiceAddResponse:
        """Create an instant voice clone"""
        return self._client.post(f"/v1/voices/add", data=body)
