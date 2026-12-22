from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import DeleteResult, KlingAvatarCreateRequest, KlingImageToVideoRequest, KlingVideoGenerationRequest, KlingVideoGenerationTask, OpenAiVideo, OpenAiVideoCharacter, OpenAiVideoCharacterCreateRequest, OpenAiVideoCreateRequest, OpenAiVideoEditRequest, OpenAiVideoExtendRequest, OpenAiVideoList, OpenAiVideoRemixRequest

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"

def serialize_path_parameter(value: Any, spec: Dict[str, Any]) -> str:
    if value is None:
        return ''

    style = str(spec.get('style') or 'simple')
    name = str(spec.get('name') or '')
    explode = bool(spec.get('explode'))
    if isinstance(value, (list, tuple)):
        return serialize_path_array(name, value, style, explode)
    if isinstance(value, dict):
        return serialize_path_object(name, value, style, explode)
    return path_prefix(name, style) + encode_path_value(serialize_path_primitive(value))


def serialize_path_array(name: str, values: Any, style: str, explode: bool) -> str:
    serialized = [encode_path_value(serialize_path_primitive(item)) for item in values if item is not None]
    if not serialized:
        return path_prefix(name, style)
    if style == 'matrix':
        return ''.join(f";{name}={item}" for item in serialized) if explode else f";{name}={','.join(serialized)}"
    return path_prefix(name, style) + ('.' if explode else ',').join(serialized)


def serialize_path_object(name: str, value: Dict[str, Any], style: str, explode: bool) -> str:
    entries = [(key, entry_value) for key, entry_value in value.items() if entry_value is not None]
    if not entries:
        return path_prefix(name, style)
    if style == 'matrix':
        if explode:
            return ''.join(f";{encode_path_value(str(key))}={encode_path_value(serialize_path_primitive(entry_value))}" for key, entry_value in entries)
        serialized = ','.join(item for key, entry_value in entries for item in (encode_path_value(str(key)), encode_path_value(serialize_path_primitive(entry_value))))
        return f";{name}={serialized}"
    if explode:
        separator = '.' if style == 'label' else ','
        serialized = separator.join(f"{encode_path_value(str(key))}={encode_path_value(serialize_path_primitive(entry_value))}" for key, entry_value in entries)
    else:
        serialized = ','.join(item for key, entry_value in entries for item in (encode_path_value(str(key)), encode_path_value(serialize_path_primitive(entry_value))))
    return path_prefix(name, style) + serialized


def path_prefix(name: str, style: str) -> str:
    if style == 'label':
        return '.'
    if style == 'matrix':
        return f";{name}"
    return ''


def encode_path_value(value: str) -> str:
    from urllib.parse import quote

    return quote(value, safe='')


def serialize_path_primitive(value: Any) -> str:
    if isinstance(value, dict):
        import json

        return json.dumps(value, separators=(',', ':'))
    return str(value)


def build_query_string(parameters: List[Dict[str, Any]]) -> str:
    pairs: List[str] = []
    for parameter in parameters:
        append_serialized_parameter(pairs, parameter)
    return '&'.join(pairs)


def append_serialized_parameter(pairs: List[str], parameter: Dict[str, Any]) -> None:
    value = parameter.get('value')
    if value is None:
        return

    name = str(parameter.get('name') or '')
    allow_reserved = bool(parameter.get('allow_reserved'))
    content_type = parameter.get('content_type')
    if content_type:
        import json

        pairs.append(f"{encode_query_component(name)}={encode_query_value(json.dumps(value, separators=(',', ':')), allow_reserved)}")
        return

    style = str(parameter.get('style') or 'form')
    explode = bool(parameter.get('explode'))
    if style == 'deepObject':
        append_deep_object_parameter(pairs, name, value, allow_reserved)
        return
    if isinstance(value, (list, tuple)):
        append_array_parameter(pairs, name, value, style, explode, allow_reserved)
        return
    if isinstance(value, dict):
        append_object_parameter(pairs, name, value, style, explode, allow_reserved)
        return

    pairs.append(f"{encode_query_component(name)}={encode_query_value(serialize_primitive(value), allow_reserved)}")


def append_array_parameter(
    pairs: List[str],
    name: str,
    value: Any,
    style: str,
    explode: bool,
    allow_reserved: bool,
) -> None:
    values = [serialize_primitive(item) for item in value if item is not None]
    if not values:
        return

    if style == 'form' and explode:
        for item in values:
            pairs.append(f"{encode_query_component(name)}={encode_query_value(item, allow_reserved)}")
        return

    pairs.append(f"{encode_query_component(name)}={encode_query_value(','.join(values), allow_reserved)}")


def append_object_parameter(
    pairs: List[str],
    name: str,
    value: Dict[str, Any],
    style: str,
    explode: bool,
    allow_reserved: bool,
) -> None:
    entries = [(key, entry_value) for key, entry_value in value.items() if entry_value is not None]
    if not entries:
        return

    if style == 'form' and explode:
        for key, entry_value in entries:
            pairs.append(f"{encode_query_component(str(key))}={encode_query_value(serialize_primitive(entry_value), allow_reserved)}")
        return

    serialized = ','.join(
        item
        for key, entry_value in entries
        for item in (str(key), serialize_primitive(entry_value))
    )
    pairs.append(f"{encode_query_component(name)}={encode_query_value(serialized, allow_reserved)}")


def append_deep_object_parameter(pairs: List[str], name: str, value: Any, allow_reserved: bool) -> None:
    if not isinstance(value, dict):
        pairs.append(f"{encode_query_component(name)}={encode_query_value(serialize_primitive(value), allow_reserved)}")
        return

    for key, entry_value in value.items():
        if entry_value is None:
            continue
        pairs.append(f"{encode_query_component(f'{name}[{key}]')}={encode_query_value(serialize_primitive(entry_value), allow_reserved)}")


def serialize_primitive(value: Any) -> str:
    if isinstance(value, dict):
        import json

        return json.dumps(value, separators=(',', ':'))
    return str(value)


def encode_query_component(value: str) -> str:
    from urllib.parse import quote

    return quote(value, safe='')


def encode_query_value(value: str, allow_reserved: bool) -> str:
    from urllib.parse import quote

    return quote(value, safe=':/?#[]@!$&\'()*+,;=' if allow_reserved else '')




class VideoApi:
    """video API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def list(self, limit: Optional[int] = None, order: Optional[str] = None, after: Optional[str] = None, before: Optional[str] = None) -> OpenAiVideoList:
        """List videos"""
        query = build_query_string([
            {'name': 'limit', 'value': limit, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'order', 'value': order, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'after', 'value': after, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'before', 'value': before, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/v1/videos", query))

    def create(self, body: OpenAiVideoCreateRequest) -> OpenAiVideo:
        """Create video"""
        return self._client.post(f"/v1/videos", json=body)

    def create_avatar_image2video(self, body: KlingAvatarCreateRequest) -> KlingVideoGenerationTask:
        """Kling create avatar video"""
        return self._client.post(f"/v1/videos/avatar/image2video", json=body)

    def create_character(self, body: OpenAiVideoCharacterCreateRequest) -> OpenAiVideoCharacter:
        """Create video character"""
        return self._client.post(f"/v1/videos/characters", json=body)

    def list_characters(self, character_id: str) -> OpenAiVideoCharacter:
        """Retrieve video character"""
        return self._client.get(f"/v1/videos/characters/{serialize_path_parameter(character_id, {'name': 'character_id', 'style': 'simple', 'explode': False})}")

    def create_edit(self, body: OpenAiVideoEditRequest) -> OpenAiVideo:
        """Edit video"""
        return self._client.post(f"/v1/videos/edits", json=body)

    def create_extension(self, body: OpenAiVideoExtendRequest) -> OpenAiVideo:
        """Extend video"""
        return self._client.post(f"/v1/videos/extensions", json=body)

    def create_image2video(self, body: KlingImageToVideoRequest) -> KlingVideoGenerationTask:
        """Kling image to video"""
        return self._client.post(f"/v1/videos/image2video", json=body)

    def list_image2video(self, task_id: str) -> KlingVideoGenerationTask:
        """Kling retrieve image-to-video generation"""
        return self._client.get(f"/v1/videos/image2video/{serialize_path_parameter(task_id, {'name': 'task_id', 'style': 'simple', 'explode': False})}")

    def create_text2video(self, body: KlingVideoGenerationRequest) -> KlingVideoGenerationTask:
        """Kling video generation"""
        return self._client.post(f"/v1/videos/text2video", json=body)

    def list_text2video(self, task_id: str) -> KlingVideoGenerationTask:
        """Kling retrieve video generation"""
        return self._client.get(f"/v1/videos/text2video/{serialize_path_parameter(task_id, {'name': 'task_id', 'style': 'simple', 'explode': False})}")

    def delete(self, video_id: str) -> DeleteResult:
        """Delete video"""
        return self._client.delete(f"/v1/videos/{serialize_path_parameter(video_id, {'name': 'video_id', 'style': 'simple', 'explode': False})}")

    def retrieve(self, video_id: str) -> OpenAiVideo:
        """Retrieve video"""
        return self._client.get(f"/v1/videos/{serialize_path_parameter(video_id, {'name': 'video_id', 'style': 'simple', 'explode': False})}")

    def content(self, video_id: str) -> bytes:
        """Retrieve video content"""
        return self._client.request_bytes('GET', f"/v1/videos/{serialize_path_parameter(video_id, {'name': 'video_id', 'style': 'simple', 'explode': False})}/content")

    def create_remix(self, video_id: str, body: OpenAiVideoRemixRequest) -> OpenAiVideo:
        """Remix video"""
        return self._client.post(f"/v1/videos/{serialize_path_parameter(video_id, {'name': 'video_id', 'style': 'simple', 'explode': False})}/remix", json=body)
