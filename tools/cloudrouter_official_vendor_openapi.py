#!/usr/bin/env python3
"""Generate per-vendor OpenAPI views whose paths are the vendors' official root paths.

The aggregate `cloudrouter-open-api.openapi.json` keeps the historically published
`/<vendor>/...` rows (and the generated SDKs built from them) for backward
compatibility. Vendor SDKs and tools, however, only replace the host of their
official base URL. This generator projects the aggregate vendor operations onto
those official root paths and writes one additive OpenAPI document per vendor.

Usage:
  python -B -m tools.cloudrouter_official_vendor_openapi --root .
  python -B -m tools.cloudrouter_official_vendor_openapi --root . --check
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
from pathlib import Path
from typing import Any

SOURCE = Path("apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json")
OUTPUT_DIR = Path("generated/openapi/official")
MANIFEST = OUTPUT_DIR / "manifest.json"
CATALOG_MODELS = Path("../sdkwork-models/models")

METHODS = ("get", "post", "put", "patch", "delete", "options", "head")

ROOT_SEGMENTS = {
    "v1",
    "v1beta",
    "upload",
    "ent",
    "dream-machine",
    "openapi",
    "v2beta",
    "api",
    "apps",
    "step_plan",
    "compatible-mode",
    "openai",
    "v2",
    "responses",
}

# Contract rows whose generated SDK path is a compatibility alias. The runtime
# canonicalizes them to the vendor's official upstream path; the official view
# publishes that path as its primary path and keeps the legacy row in metadata.
CONTRACT_ALIAS_OFFICIAL_PATHS = {
    "/kling/v1/tasks/{task_id}": "/v1/images/generations/{task_id}",
    "/kling/v1/videos/generations": "/v1/videos/text2video",
    "/kling/v1/videos/generations/{task_id}": "/v1/videos/text2video/{task_id}",
    "/kling/v1/videos/avatar": "/v1/videos/avatar/image2video",
    "/kling/v1/videos/motion-control": "/motion-control/kling-2.6",
    "/luma_ai/dream-machine/v1/generations": "/dream-machine/v1/generations/video",
    "/alibaba/api/v1/services/audio/tts/SpeechSynthesizer": (
        "/api/v1/services/aigc/multimodal-generation/generation"
    ),
    "/minimax/v1/image_generation": "/v1/images/generations",
}

VENDOR_TITLES = {
    "alibaba": "Alibaba DashScope",
    "anthropic": "Anthropic",
    "black_forest_labs": "Black Forest Labs",
    "bytedance": "ByteDance Ark",
    "elevenlabs": "ElevenLabs",
    "google": "Google Gemini",
    "jimeng": "Jimeng",
    "kling": "Kling",
    "luma_ai": "Luma AI",
    "minimax": "MiniMax",
    "mureka": "Mureka",
    "pixverse": "PixVerse",
    "runway": "Runway",
    "sstability_ai": "Stability AI",
    "stability_ai": "Stability AI",
    "suno": "Suno",
    "typesafe": "TypeSafe AI",
    "vidu": "Vidu",
    "volcengine": "Volcengine Ark",
    "xai": "xAI",
    "zhipu": "Zhipu",
}

CATALOG_TO_NAMESPACE = {"kuaishou": "kling", "gemini": "google"}
NAMESPACE_TO_CATALOG = {namespace: vendor for vendor, namespace in CATALOG_TO_NAMESPACE.items()}


def namespace_of(path: str) -> str | None:
    segments = [segment for segment in path.split("/") if segment]
    if not segments:
        return None
    first = segments[0]
    if first in ROOT_SEGMENTS:
        return None
    return first


def official_contract_path(contract_path: str) -> str:
    override = CONTRACT_ALIAS_OFFICIAL_PATHS.get(contract_path)
    if override is not None:
        return override
    if contract_path.startswith("/google/v1beta/models/"):
        relative = contract_path[len("/google") :]
        if relative.endswith(":generateImages"):
            return relative[: -len(":generateImages")] + ":predict"
        if relative.endswith(":generateVideos"):
            return relative[: -len(":generateVideos")] + ":predictLongRunning"
        return relative
    namespace = namespace_of(contract_path)
    if namespace is None:
        return contract_path
    stripped = contract_path[len(f"/{namespace}") :]
    return stripped or "/"


def catalog_protocols(root: Path) -> dict[str, dict[str, Any]]:
    """Read official protocol base-path prefixes and capabilities from the model catalog."""
    result: dict[str, dict[str, Any]] = {}
    catalog_root = (root / CATALOG_MODELS).resolve()
    if not catalog_root.is_dir():
        return result
    for vendor_dir in sorted(catalog_root.iterdir()):
        if not vendor_dir.is_dir():
            continue
        for region_dir in sorted(vendor_dir.iterdir()):
            vendor_file = region_dir / "vendor.json"
            if not vendor_file.is_file():
                continue
            record = json.loads(vendor_file.read_text(encoding="utf-8-sig"))
            catalog_vendor = str(record.get("vendorCode") or vendor_dir.name)
            namespace = CATALOG_TO_NAMESPACE.get(catalog_vendor, catalog_vendor)
            entry = result.setdefault(
                namespace, {"protocols": {}, "capabilities": set()}
            )
            entry["capabilities"].update(record.get("capabilities") or [])
            for protocol, base in (record.get("protocolBaseUrls") or {}).items():
                if not isinstance(base, dict):
                    continue
                prefix = str(base.get("pathPrefix") or "").strip()
                entry["protocols"].setdefault(protocol, set()).add(prefix)
    return result


def protocol_contract_paths(
    vendor: str,
    protocol: str,
    capabilities: set[str],
    contract_paths: dict[str, Any],
) -> list[str]:
    """Contract operations that belong to a vendor's declared standard protocol."""
    def wanted(path: str) -> bool:
        return path in contract_paths

    if protocol == "openai_compatible":
        if vendor == "openai":
            return sorted(path for path in contract_paths if path.startswith("/v1/"))
        selected: set[str] = set()
        for path in ("/v1/models", "/v1/models/{model}"):
            if wanted(path):
                selected.add(path)
        if "chat" in capabilities:
            selected.update(path for path in ("/v1/chat/completions", "/v1/completions") if wanted(path))
        if "embedding" in capabilities and wanted("/v1/embeddings"):
            selected.add("/v1/embeddings")
        if "audio" in capabilities:
            selected.update(
                path
                for path in (
                    "/v1/audio/speech",
                    "/v1/audio/transcriptions",
                    "/v1/audio/translations",
                )
                if wanted(path)
            )
        if "image" in capabilities:
            selected.update(
                path
                for path in (
                    "/v1/images/generations",
                    "/v1/images/edits",
                    "/v1/images/variations",
                )
                if wanted(path)
            )
        return sorted(selected)
    if protocol == "openai_responses":
        if "chat" not in capabilities and vendor != "openai":
            return []
        return sorted(path for path in contract_paths if path.startswith("/v1/responses"))
    if protocol == "anthropic_messages":
        if vendor == "anthropic":
            selected = [
                path
                for path in contract_paths
                if path.startswith("/anthropic/")
                or contract_legacy_path(path, contract_paths[path]).startswith(
                    "/anthropic/"
                )
            ]
        else:
            selected = [
                path
                for path in contract_paths
                if contract_legacy_path(path, contract_paths[path]).startswith(
                    "/anthropic/v1/messages"
                )
            ]
        return sorted(selected)
    return []


def append_protocol_official_path(prefix: str, suffix: str) -> str:
    prefix = prefix.rstrip("/")
    if not suffix:
        return prefix or "/"
    if not prefix:
        return suffix
    return f"{prefix}{suffix if suffix.startswith('/') else '/' + suffix}"


def protocol_official_path(
    contract_path: str,
    protocol: str,
    prefix: str,
    legacy_path: str | None = None,
) -> str | None:
    if protocol == "anthropic_messages":
        base_path = legacy_path or contract_path
        if base_path == "/anthropic" or base_path.startswith("/anthropic/"):
            return append_protocol_official_path(
                prefix, base_path[len("/anthropic") :]
            )
        return None
    if contract_path == "/v1" or contract_path.startswith("/v1/"):
        return append_protocol_official_path(prefix, contract_path[len("/v1") :])
    return None


def contract_legacy_path(contract_path: str, item: dict[str, Any]) -> str:
    for method in METHODS:
        operation = item.get(method)
        if isinstance(operation, dict) and isinstance(
            operation.get("x-sdkwork-legacy-contract-path"), str
        ):
            return operation["x-sdkwork-legacy-contract-path"]
    return contract_path


def collect_refs(node: Any, found: set[tuple[str, str]]) -> None:
    if isinstance(node, dict):
        ref = node.get("$ref")
        if isinstance(ref, str) and ref.startswith("#/components/"):
            parts = ref.split("/")
            if len(parts) >= 4:
                found.add((parts[2], parts[3]))
        for value in node.values():
            collect_refs(value, found)
    elif isinstance(node, list):
        for value in node:
            collect_refs(value, found)


def resolve_component_refs(
    source_components: dict[str, Any], referenced: set[tuple[str, str]]
) -> dict[str, Any]:
    resolved: dict[str, Any] = {}
    pending = sorted(referenced, reverse=True)
    seen: set[tuple[str, str]] = set()
    while pending:
        section, name = pending.pop()
        if (section, name) in seen:
            continue
        seen.add((section, name))
        component = source_components.get(section, {}).get(name)
        if component is None:
            continue
        resolved.setdefault(section, {})[name] = copy.deepcopy(component)
        nested: set[tuple[str, str]] = set()
        collect_refs(component, nested)
        pending.extend(sorted(nested, reverse=True))
    return resolved


def generate_documents(root: Path) -> dict[str, dict[str, Any]]:
    source = json.loads((root / SOURCE).read_text(encoding="utf-8-sig"))
    paths = source.get("paths") or {}
    components = source.get("components") or {}

    by_vendor: dict[str, dict[str, Any]] = {}
    legacy_paths: dict[str, dict[str, str]] = {}
    for contract_path, item in paths.items():
        if not isinstance(item, dict):
            continue
        namespace = item.get("x-sdkwork-vendor-namespace")
        if namespace is None:
            for method in METHODS:
                operation = item.get(method)
                if isinstance(operation, dict):
                    namespace = operation.get("x-sdkwork-vendor-namespace")
                    if namespace:
                        break
        if namespace is None:
            namespace = namespace_of(contract_path)
        if namespace is None:
            continue
        official_path = official_contract_path(contract_path)
        for method in METHODS:
            operation = item.get(method)
            if not isinstance(operation, dict):
                continue
            projected_path = operation.get("x-sdkwork-official-path")
            if isinstance(projected_path, str):
                official_path = projected_path
                break
        legacy_path = contract_path
        for method in METHODS:
            operation = item.get(method)
            if not isinstance(operation, dict):
                continue
            legacy_value = operation.get("x-sdkwork-legacy-contract-path")
            if isinstance(legacy_value, str):
                legacy_path = legacy_value
                break
        vendor_paths = by_vendor.setdefault(namespace, {})
        legacy_paths.setdefault(namespace, {})[f"{official_path}"] = legacy_path
        target_item = vendor_paths.setdefault(official_path, {})
        for method in METHODS:
            if method not in item:
                continue
            if method in target_item:
                raise ValueError(
                    f"duplicate official path {official_path} {method} in {namespace}"
                )
            target_item[method] = copy.deepcopy(item[method])
            target_item[method]["x-sdkwork-legacy-contract-path"] = legacy_path
            target_item[method]["x-sdkwork-official-path"] = official_path
        if "parameters" in item:
            target_item["parameters"] = copy.deepcopy(item["parameters"])

    # Project the shared OpenAI/Anthropic protocol faces onto each vendor's
    # declared official base-path prefix. Vendor-native operations are added
    # first and win on collision (e.g. xAI's native `/v1/images/generations`
    # must not be replaced by OpenAI's generic operation).
    for vendor, protocol_info in sorted(catalog_protocols(root).items()):
        vendor_paths = by_vendor.setdefault(vendor, {})
        for protocol, prefixes in sorted(protocol_info["protocols"].items()):
            candidates = protocol_contract_paths(
                vendor, protocol, protocol_info["capabilities"], paths
            )
            for prefix in sorted(prefixes):
                for contract_path in candidates:
                    source_legacy_path = contract_legacy_path(
                        contract_path, paths[contract_path]
                    )
                    official_path = protocol_official_path(
                        contract_path,
                        protocol,
                        prefix,
                        source_legacy_path,
                    )
                    if official_path is None:
                        continue
                    source_item = paths[contract_path]
                    target_item = vendor_paths.setdefault(official_path, {})
                    for method in METHODS:
                        if method not in source_item or method in target_item:
                            continue
                        target_item[method] = copy.deepcopy(source_item[method])
                        target_item[method][
                            "x-sdkwork-legacy-contract-path"
                        ] = contract_path
                        target_item[method]["x-sdkwork-official-path"] = official_path
                        target_item[method][
                            "x-sdkwork-path-projection"
                        ] = f"protocol:{protocol}"
                    if (
                        "parameters" in source_item
                        and "parameters" not in target_item
                    ):
                        target_item["parameters"] = copy.deepcopy(
                            source_item["parameters"]
                        )
                    legacy_paths.setdefault(vendor, {}).setdefault(
                        official_path, contract_path
                    )

    documents: dict[str, dict[str, Any]] = {}
    for vendor in sorted(by_vendor):
        vendor_paths = by_vendor[vendor]
        if not vendor_paths:
            continue
        referenced: set[tuple[str, str]] = set()
        collect_refs(vendor_paths, referenced)
        used_tags = {
            tag
            for item in vendor_paths.values()
            for method in METHODS
            for tag in ((item.get(method) or {}).get("tags") or [])
        }
        tags = [
            tag
            for tag in (source.get("tags") or [])
            if not tag.get("name") or tag.get("name") in used_tags
        ]
        document: dict[str, Any] = {
            "openapi": source.get("openapi", "3.0.3"),
            "info": {
                **(source.get("info") or {}),
                "title": f"Cloud Router Open API — {VENDOR_TITLES.get(vendor, vendor)} (official root paths)",
                "description": (
                    f"Official-root projection of Cloud Router's {vendor} vendor-native and "
                    "declared standard-protocol open-api operations. Replace only the host "
                    "of the official vendor base URL with this document's server URL; "
                    "legacy /<vendor> paths remain available on the gateway for existing SDKs."
                ),
                "version": (source.get("info") or {}).get("version", "1.0.0"),
            },
            "servers": copy.deepcopy(source.get("servers") or []),
            "paths": vendor_paths,
        }
        if tags:
            document["tags"] = tags
        for key in ("security", "externalDocs"):
            if key in source:
                document[key] = copy.deepcopy(source[key])
        if referenced:
            document["components"] = resolve_component_refs(components, referenced)
        document["x-sdkwork-official-vendor"] = vendor
        document["x-sdkwork-contract-source"] = str(SOURCE).replace("\\", "/")
        document["x-sdkwork-legacy-contract-paths"] = legacy_paths[vendor]
        documents[vendor] = document
    return documents


def serialized(document: dict[str, Any]) -> str:
    return json.dumps(document, ensure_ascii=False, indent=2) + "\n"


def source_digest(root: Path) -> str:
    return hashlib.sha256((root / SOURCE).read_bytes()).hexdigest()


def manifest_for(root: Path, documents: dict[str, dict[str, Any]]) -> dict[str, Any]:
    return {
        "schemaVersion": "1.0.0",
        "generator": "tools.cloudrouter_official_vendor_openapi",
        "source": str(SOURCE).replace("\\", "/"),
        "sourceSha256": source_digest(root),
        "vendors": {
            vendor: {
                "file": f"{vendor}.openapi.json",
                "paths": len(document.get("paths") or {}),
                "sha256": hashlib.sha256(serialized(document).encode("utf-8")).hexdigest(),
            }
            for vendor, document in sorted(documents.items())
        },
    }


def check(root: Path) -> list[str]:
    failures: list[str] = []
    documents = generate_documents(root)
    manifest_path = root / MANIFEST
    if not manifest_path.is_file():
        return [f"{MANIFEST} is missing"]
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as error:
        return [f"{MANIFEST} is invalid JSON: {error}"]
    if manifest.get("sourceSha256") != source_digest(root):
        failures.append(f"{MANIFEST}: source digest is stale")
    expected_vendors = set(documents)
    listed_vendors = set((manifest.get("vendors") or {}).keys())
    if expected_vendors != listed_vendors:
        failures.append(
            f"{MANIFEST}: vendors differ: expected {sorted(expected_vendors)}, got {sorted(listed_vendors)}"
        )
    for vendor, document in sorted(documents.items()):
        path = root / OUTPUT_DIR / f"{vendor}.openapi.json"
        if not path.is_file():
            failures.append(f"{path} is missing")
            continue
        actual = path.read_text(encoding="utf-8")
        expected = serialized(document)
        if actual != expected:
            failures.append(f"{path} is stale; run the generator")
        entry = (manifest.get("vendors") or {}).get(vendor) or {}
        if entry.get("sha256") != hashlib.sha256(expected.encode("utf-8")).hexdigest():
            failures.append(f"{MANIFEST}: digest for {vendor} is stale")
    return failures


def write(root: Path) -> Path:
    documents = generate_documents(root)
    output_dir = root / OUTPUT_DIR
    output_dir.mkdir(parents=True, exist_ok=True)
    for vendor, document in sorted(documents.items()):
        (output_dir / f"{vendor}.openapi.json").write_text(
            serialized(document), encoding="utf-8"
        )
    (output_dir / "manifest.json").write_text(
        json.dumps(manifest_for(root, documents), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return output_dir


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    root = args.root.resolve()
    if args.check:
        failures = check(root)
        if failures:
            for failure in failures:
                print(failure)
            return 1
        print("Official vendor OpenAPI documents are current")
        return 0
    output = write(root)
    print(f"Wrote official vendor OpenAPI documents to {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
