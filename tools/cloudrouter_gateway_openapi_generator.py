from __future__ import annotations

import argparse
import copy
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from tools.cloudrouter_official_vendor_openapi import (
    namespace_of as official_namespace_of,
    official_contract_path as official_contract_path_for,
)


@dataclass(frozen=True)
class CloudRouterGatewayOpenApiCheckResult:
    ok: bool
    messages: list[str]


@dataclass(frozen=True)
class VendorSchemaQualityAudit:
    unregistered_vendor_paths: list[str]
    root_schema_names: set[str]
    reachable_schema_names: set[str]
    unresolved_refs: list[str]
    non_component_payload_schemas: list[str]
    optional_request_bodies: list[str]
    path_parameter_mismatches: list[str]
    query_parameter_mismatches: list[str]
    open_object_components: list[str]
    unregistered_operation_tags: list[str]
    generic_payload_refs: list[str]
    missing_component_descriptions: list[str]
    inline_free_form_objects: list[str]
    anonymous_object_union_branches: list[str]


@dataclass(frozen=True)
class PublicPayloadSchemaQualityAudit:
    generic_payload_refs: list[str]
    unresolved_refs: list[str]
    ref_siblings: list[str]
    empty_schema_shapes: list[str]
    untyped_component_properties: list[str]
    open_object_components: list[str]


@dataclass(frozen=True)
class OpenApiReferenceStandardAudit:
    missing_request_body_descriptions: list[str]
    missing_schema_descriptions: list[str]
    missing_union_branch_descriptions: list[str]
    missing_additional_properties_descriptions: list[str]
    null_type_schemas: list[str]
    nullable_schemas_without_type: list[str]
    invalid_array_schemas: list[str]
    misplaced_object_keywords: list[str]
    missing_required_properties: list[str]


GENERIC_VENDOR_SCHEMA_REFS = {
    "#/components/schemas/JsonObject",
    "#/components/schemas/ProviderMultipartRequest",
}

VENDOR_PROVIDER_PREFIXES = {
    "alibaba",
    "black_forest_labs",
    "bytedance",
    "google",
    "anthropic",
    "jimeng",
    "luma_ai",
    "pixverse",
    "runway",
    "stability_ai",
    "volcengine",
    "suno",
    "kling",
    "vidu",
    "minimax",
    "mureka",
    "elevenlabs",
    "typesafe",
    "xai",
    "zhipu",
}

# The OpenAI-compatible surface. `x-api-prefix` names it, but provider-native
# routes are registered verbatim on the same origin (`/kling/v1/videos/avatar`).
OPEN_API_PREFIX = "/v1"


def _without_standard_extensions(value: Any) -> Any:
    """Return the document with `x-sdkwork-*` metadata removed.

    Standard contract extensions are applied by
    `tools.sync-cloudrouter-api-standard-extensions.mjs`; the gateway
    generator's staleness check must compare the authored contract, not the
    stamping layer.
    """
    if isinstance(value, dict):
        return {
            key: _without_standard_extensions(item)
            for key, item in value.items()
            if not key.startswith("x-sdkwork-")
        }
    if isinstance(value, list):
        return [_without_standard_extensions(item) for item in value]
    return value


def vendor_path_prefixes_from_paths(
    paths: dict[str, Any],
    api_prefix: str = OPEN_API_PREFIX,
) -> list[str]:
    """Top-level namespaces served *outside* the OpenAI-compatible prefix.

    `x-api-prefix` describes one family of the open-api surface, not the mount
    point of the surface. SDK generators apply that prefix to every path unless
    they are told which top-level segments are registered verbatim, so a
    provider-native path used to be emitted as `/v1/kling/v1/videos/avatar`.
    The gateway answers 404 for that: `invocation_http::classify_request`
    classifies any `/v1/...` path as an OpenAI-compatible resource, so the
    provider-native route is never reached. Derived from the contract itself so
    the declaration cannot drift from the paths it describes.
    """
    prefix_segment = api_prefix.strip("/")
    prefixes: set[str] = set()
    for raw_path in paths:
        segments = [segment for segment in str(raw_path).split("/") if segment]
        if not segments or segments[0] == prefix_segment:
            continue
        prefixes.add(segments[0])
    return sorted(prefixes)


def audit_vendor_schema_quality(
    spec: dict[str, Any],
    *,
    provider_prefixes: set[str] | None = None,
) -> VendorSchemaQualityAudit:
    provider_prefixes = provider_prefixes or VENDOR_PROVIDER_PREFIXES
    schemas = spec.get("components", {}).get("schemas", {})
    if not isinstance(schemas, dict):
        schemas = {}

    root_schema_names: set[str] = set()
    reachable_schema_names: set[str] = set()
    unresolved_refs: list[str] = []
    non_component_payload_schemas: list[str] = []
    optional_request_bodies: list[str] = []
    path_parameter_mismatches: list[str] = []
    query_parameter_mismatches: list[str] = []
    open_object_components: list[str] = []
    unregistered_operation_tags: list[str] = []
    generic_payload_refs: list[str] = []
    missing_component_descriptions: list[str] = []
    inline_free_form_objects: list[str] = []
    anonymous_object_union_branches: list[str] = []
    unregistered_vendor_paths: list[str] = []
    visited_schema_names: set[str] = set()
    declared_tags = {
        tag["name"]
        for tag in spec.get("tags", [])
        if isinstance(tag, dict) and isinstance(tag.get("name"), str)
    }

    for path, path_item in spec.get("paths", {}).items():
        if not isinstance(path, str) or not isinstance(path_item, dict):
            continue
        vendor_namespace = path_item.get("x-sdkwork-vendor-namespace")
        if not isinstance(vendor_namespace, str):
            vendor_namespace = next(
                (
                    operation.get("x-sdkwork-vendor-namespace")
                    for operation in path_item.values()
                    if isinstance(operation, dict)
                    and isinstance(operation.get("x-sdkwork-vendor-namespace"), str)
                ),
                None,
            )
        if vendor_namespace is None and (path.startswith("/v1/") or path == "/v1"):
            continue
        path_segments = path.split("/")
        provider_prefix = path_segments[1] if len(path_segments) > 1 else ""
        if vendor_namespace is None and provider_prefix not in provider_prefixes:
            unregistered_vendor_paths.append(path)
            continue

        expected_path_parameters = {parameter.lstrip("*") for parameter in re.findall(r"\{([^}]+)\}", path)}
        for method, operation in path_item.items():
            if method.startswith("x-") or not isinstance(operation, dict):
                continue

            operation_tags = operation.get("tags")
            if not isinstance(operation_tags, list) or not operation_tags:
                unregistered_operation_tags.append(f"{method.upper()} {path} must declare at least one tag")
            else:
                for tag in operation_tags:
                    if not isinstance(tag, str) or tag not in declared_tags:
                        unregistered_operation_tags.append(
                            f"{method.upper()} {path} uses undeclared tag {tag}"
                        )

            _audit_path_parameters(
                expected_path_parameters=expected_path_parameters,
                operation=operation,
                location=f"{method.upper()} {path}",
                path_parameter_mismatches=path_parameter_mismatches,
            )
            _audit_query_parameters(
                operation=operation,
                location=f"{method.upper()} {path}",
                query_parameter_mismatches=query_parameter_mismatches,
            )

            request_body = operation.get("requestBody", {})
            if isinstance(request_body, dict) and request_body.get("content"):
                if request_body.get("required") is not True:
                    optional_request_bodies.append(f"{method.upper()} {path} requestBody must be required")

            for content_type, media_type in request_body.get("content", {}).items():
                if not isinstance(media_type, dict):
                    continue
                _audit_payload_schema(
                    schema=media_type.get("schema"),
                    location=f"{method.upper()} {path} {content_type} request",
                    root_schema_names=root_schema_names,
                    non_component_payload_schemas=non_component_payload_schemas,
                    generic_payload_refs=generic_payload_refs,
                )

            for status, response in operation.get("responses", {}).items():
                if not isinstance(response, dict):
                    continue
                for content_type, media_type in response.get("content", {}).items():
                    if not isinstance(media_type, dict):
                        continue
                    _audit_payload_schema(
                        schema=media_type.get("schema"),
                        location=f"{method.upper()} {path} {status} {content_type} response",
                        root_schema_names=root_schema_names,
                        non_component_payload_schemas=non_component_payload_schemas,
                        generic_payload_refs=generic_payload_refs,
                    )

    def visit(schema: Any, location: str) -> None:
        if not isinstance(schema, dict):
            return

        schema_ref = _component_schema_ref(schema)
        if schema_ref is not None:
            if schema_ref not in schemas:
                unresolved_refs.append(f"{location} -> #/components/schemas/{schema_ref}")
                return
            if schema_ref in visited_schema_names:
                return
            visited_schema_names.add(schema_ref)
            reachable_schema_names.add(schema_ref)
            visit(schemas[schema_ref], f"#/components/schemas/{schema_ref}")
            return

        properties = schema.get("properties")
        additional_properties = schema.get("additionalProperties")
        if location.startswith("#/components/schemas/") and "." not in location:
            description = schema.get("description")
            if not isinstance(description, str) or not description.strip():
                missing_component_descriptions.append(location)
            if schema.get("type") == "object":
                additional_properties = schema.get("additionalProperties")
                if additional_properties is True or additional_properties is None:
                    open_object_components.append(
                        f"{location} must set additionalProperties to false or a typed schema"
                    )

        if (
            (".properties." in location or ".items" in location)
            and schema.get("type") == "object"
            and not isinstance(properties, dict)
            and additional_properties is True
        ):
            inline_free_form_objects.append(location)

        if isinstance(properties, dict):
            for property_name, property_schema in properties.items():
                visit(property_schema, f"{location}.properties.{property_name}")

        items = schema.get("items")
        if isinstance(items, dict):
            visit(items, f"{location}.items")

        if isinstance(additional_properties, dict):
            visit(additional_properties, f"{location}.additionalProperties")

        for union_key in ["oneOf", "anyOf", "allOf"]:
            union_schemas = schema.get(union_key)
            if not isinstance(union_schemas, list):
                continue
            for index, union_schema in enumerate(union_schemas):
                if not isinstance(union_schema, dict):
                    continue
                if union_schema.get("type") == "object" and "$ref" not in union_schema:
                    anonymous_object_union_branches.append(f"{location}.{union_key}[{index}]")
                visit(union_schema, f"{location}.{union_key}[{index}]")

    for root_schema_name in sorted(root_schema_names):
        visit({"$ref": f"#/components/schemas/{root_schema_name}"}, f"#/vendor-roots/{root_schema_name}")

    return VendorSchemaQualityAudit(
        unregistered_vendor_paths=sorted(set(unregistered_vendor_paths)),
        root_schema_names=root_schema_names,
        reachable_schema_names=reachable_schema_names,
        unresolved_refs=sorted(set(unresolved_refs)),
        non_component_payload_schemas=sorted(set(non_component_payload_schemas)),
        optional_request_bodies=sorted(set(optional_request_bodies)),
        path_parameter_mismatches=sorted(set(path_parameter_mismatches)),
        query_parameter_mismatches=sorted(set(query_parameter_mismatches)),
        open_object_components=sorted(set(open_object_components)),
        unregistered_operation_tags=sorted(set(unregistered_operation_tags)),
        generic_payload_refs=sorted(set(generic_payload_refs)),
        missing_component_descriptions=sorted(set(missing_component_descriptions)),
        inline_free_form_objects=sorted(set(inline_free_form_objects)),
        anonymous_object_union_branches=sorted(set(anonymous_object_union_branches)),
    )


def audit_public_payload_schema_quality(spec: dict[str, Any]) -> PublicPayloadSchemaQualityAudit:
    schemas = spec.get("components", {}).get("schemas", {})
    if not isinstance(schemas, dict):
        schemas = {}

    generic_payload_refs: list[str] = []
    unresolved_refs: list[str] = []
    ref_siblings: list[str] = []
    empty_schema_shapes: list[str] = []
    untyped_component_properties: list[str] = []
    open_object_components: list[str] = []

    for path, path_item in spec.get("paths", {}).items():
        if not isinstance(path, str) or not isinstance(path_item, dict):
            continue
        if path_item.get("x-sdkwork-vendor-namespace"):
            continue
        if path != "/v1" and not path.startswith("/v1/"):
            continue
        for method, operation in path_item.items():
            if method.startswith("x-") or not isinstance(operation, dict):
                continue

            request_body = operation.get("requestBody", {})
            if isinstance(request_body, dict):
                for content_type, media_type in request_body.get("content", {}).items():
                    if not isinstance(media_type, dict):
                        continue
                    schema_ref = _raw_schema_ref(media_type.get("schema"))
                    if schema_ref in GENERIC_VENDOR_SCHEMA_REFS:
                        generic_payload_refs.append(
                            f"{method.upper()} {path} {content_type} request uses {schema_ref}"
                        )

            for status, response in operation.get("responses", {}).items():
                if not isinstance(response, dict):
                    continue
                for content_type, media_type in response.get("content", {}).items():
                    if not isinstance(media_type, dict):
                        continue
                    schema_ref = _raw_schema_ref(media_type.get("schema"))
                    if schema_ref in GENERIC_VENDOR_SCHEMA_REFS:
                        generic_payload_refs.append(
                            f"{method.upper()} {path} {status} {content_type} response uses {schema_ref}"
                        )

    def visit_schema(node: Any, location: str) -> None:
        if isinstance(node, dict):
            if not node:
                empty_schema_shapes.append(location)
                return
            raw_ref = _raw_schema_ref(node)
            if raw_ref is not None:
                if len(node) > 1:
                    ref_siblings.append(f"{location} uses $ref with sibling keys {sorted(node)}")
                if raw_ref.startswith("#/components/schemas/"):
                    schema_name = raw_ref.rsplit("/", 1)[-1]
                    if schema_name not in schemas:
                        unresolved_refs.append(f"{location} -> {raw_ref}")
            if node.get("type") == "object" and node.get("additionalProperties") is True:
                open_object_components.append(
                    f"{location} must set additionalProperties to false or a typed schema"
                )
            if location.startswith("#/components/schemas") and node.get("type") == "object":
                properties = node.get("properties")
                if isinstance(properties, dict):
                    for property_name, property_schema in properties.items():
                        if not isinstance(property_schema, dict):
                            continue
                        has_schema_shape = any(
                            key in property_schema
                            for key in (
                                "$ref",
                                "type",
                                "oneOf",
                                "anyOf",
                                "allOf",
                                "enum",
                                "const",
                                "items",
                                "properties",
                                "additionalProperties",
                            )
                        )
                        if not has_schema_shape:
                            untyped_component_properties.append(
                                f"{location}.properties.{property_name} must declare a type, ref, union, or structured schema shape"
                            )
            for key, value in node.items():
                visit_schema(value, f"{location}.{key}")
        elif isinstance(node, list):
            for index, value in enumerate(node):
                visit_schema(value, f"{location}[{index}]")

    visit_schema(schemas, "#/components/schemas")

    return PublicPayloadSchemaQualityAudit(
        generic_payload_refs=sorted(set(generic_payload_refs)),
        unresolved_refs=sorted(set(unresolved_refs)),
        ref_siblings=sorted(set(ref_siblings)),
        empty_schema_shapes=sorted(set(empty_schema_shapes)),
        untyped_component_properties=sorted(set(untyped_component_properties)),
        open_object_components=sorted(set(open_object_components)),
    )


def audit_openapi_reference_standards(spec: dict[str, Any]) -> OpenApiReferenceStandardAudit:
    missing_request_body_descriptions: list[str] = []
    missing_schema_descriptions: list[str] = []
    missing_union_branch_descriptions: list[str] = []
    missing_additional_properties_descriptions: list[str] = []
    null_type_schemas: list[str] = []
    nullable_schemas_without_type: list[str] = []
    invalid_array_schemas: list[str] = []
    misplaced_object_keywords: list[str] = []
    missing_required_properties: list[str] = []

    for path, path_item in spec.get("paths", {}).items():
        if not isinstance(path, str) or not isinstance(path_item, dict):
            continue
        for method, operation in path_item.items():
            if method.startswith("x-") or not isinstance(operation, dict):
                continue
            request_body = operation.get("requestBody")
            if not isinstance(request_body, dict) or not request_body.get("content"):
                continue
            description = request_body.get("description")
            if not isinstance(description, str) or not description.strip():
                missing_request_body_descriptions.append(
                    f"{method.upper()} {path} requestBody must declare a description"
                )

    def visit_schema(node: Any, location: str) -> None:
        if isinstance(node, dict):
            if _raw_schema_ref(node) is None:
                description = node.get("description")
                if not isinstance(description, str) or not description.strip():
                    missing_schema_descriptions.append(f"{location} must declare a description")
            if node.get("type") == "null":
                null_type_schemas.append(f"{location} must use OpenAPI 3.0 nullable instead of type null")
            if node.get("nullable") is True and "type" not in node:
                nullable_schemas_without_type.append(
                    f"{location} must declare a sibling type when using OpenAPI 3.0 nullable"
                )
            schema_type = node.get("type")
            if schema_type == "array" and not isinstance(node.get("items"), dict):
                invalid_array_schemas.append(f"{location} array schema must declare items")
            if "items" in node and schema_type != "array":
                misplaced_object_keywords.append(f"{location} must not declare items unless type is array")
            if "properties" in node and schema_type not in (None, "object"):
                misplaced_object_keywords.append(
                    f"{location} must not declare properties unless type is object"
                )
            if "additionalProperties" in node and schema_type not in (None, "object"):
                misplaced_object_keywords.append(
                    f"{location} must not declare additionalProperties unless type is object"
                )
            required = node.get("required")
            properties = node.get("properties")
            if required is not None:
                if not isinstance(required, list) or any(not isinstance(item, str) for item in required):
                    missing_required_properties.append(f"{location} required must be an array of property names")
                elif isinstance(properties, dict):
                    missing = [item for item in required if item not in properties]
                    if missing:
                        missing_required_properties.append(
                            f"{location} required properties are not defined: {', '.join(sorted(missing))}"
                        )
            additional_properties = node.get("additionalProperties")
            if isinstance(additional_properties, dict):
                description = additional_properties.get("description")
                if not isinstance(description, str) or not description.strip():
                    missing_additional_properties_descriptions.append(
                        f"{location}.additionalProperties must declare a description"
                    )
            for union_key in ["oneOf", "anyOf"]:
                branches = node.get(union_key)
                if not isinstance(branches, list):
                    continue
                for index, branch in enumerate(branches):
                    if not isinstance(branch, dict):
                        continue
                    description = branch.get("description")
                    if not isinstance(description, str) or not description.strip():
                        missing_union_branch_descriptions.append(
                            f"{location}.{union_key}[{index}] must declare a description"
                        )
            properties = node.get("properties")
            if isinstance(properties, dict):
                for property_name, property_schema in properties.items():
                    visit_schema(property_schema, f"{location}.properties.{property_name}")
            items = node.get("items")
            if isinstance(items, dict):
                visit_schema(items, f"{location}.items")
            if isinstance(additional_properties, dict):
                visit_schema(additional_properties, f"{location}.additionalProperties")
            for union_key in ["oneOf", "anyOf", "allOf"]:
                branches = node.get(union_key)
                if not isinstance(branches, list):
                    continue
                for index, branch in enumerate(branches):
                    visit_schema(branch, f"{location}.{union_key}[{index}]")
            not_schema = node.get("not")
            if isinstance(not_schema, dict):
                visit_schema(not_schema, f"{location}.not")

    schemas = spec.get("components", {}).get("schemas", {})
    if isinstance(schemas, dict):
        for schema_name, schema in schemas.items():
            visit_schema(schema, f"#/components/schemas/{schema_name}")

    return OpenApiReferenceStandardAudit(
        missing_request_body_descriptions=sorted(set(missing_request_body_descriptions)),
        missing_schema_descriptions=sorted(set(missing_schema_descriptions)),
        missing_union_branch_descriptions=sorted(set(missing_union_branch_descriptions)),
        missing_additional_properties_descriptions=sorted(set(missing_additional_properties_descriptions)),
        null_type_schemas=sorted(set(null_type_schemas)),
        nullable_schemas_without_type=sorted(set(nullable_schemas_without_type)),
        invalid_array_schemas=sorted(set(invalid_array_schemas)),
        misplaced_object_keywords=sorted(set(misplaced_object_keywords)),
        missing_required_properties=sorted(set(missing_required_properties)),
    )



def _audit_path_parameters(
    *,
    expected_path_parameters: set[str],
    operation: dict[str, Any],
    location: str,
    path_parameter_mismatches: list[str],
) -> None:
    declared_parameters = [
        parameter
        for parameter in operation.get("parameters", [])
        if isinstance(parameter, dict) and parameter.get("in") == "path"
    ]
    declared_names = {parameter.get("name") for parameter in declared_parameters if isinstance(parameter.get("name"), str)}
    if declared_names != expected_path_parameters:
        path_parameter_mismatches.append(
            f"{location} path parameters mismatch: declared {sorted(declared_names)} "
            f"expected {sorted(expected_path_parameters)}"
        )

    for parameter in declared_parameters:
        parameter_name = parameter.get("name")
        if not isinstance(parameter_name, str):
            continue
        if parameter.get("required") is not True:
            path_parameter_mismatches.append(f"{location} path parameter {parameter_name} must be required")
        if not isinstance(parameter.get("schema"), dict):
            path_parameter_mismatches.append(f"{location} path parameter {parameter_name} must declare a schema")


def _audit_query_parameters(
    *,
    operation: dict[str, Any],
    location: str,
    query_parameter_mismatches: list[str],
) -> None:
    for parameter in operation.get("parameters", []):
        if not isinstance(parameter, dict) or parameter.get("in") != "query":
            continue
        parameter_name = parameter.get("name")
        if not isinstance(parameter_name, str) or not parameter_name:
            query_parameter_mismatches.append(f"{location} query parameter must declare a name")
            continue
        description = parameter.get("description")
        if not isinstance(description, str) or not description.strip():
            query_parameter_mismatches.append(f"{location} query parameter {parameter_name} must declare a description")
        if not isinstance(parameter.get("schema"), dict):
            query_parameter_mismatches.append(f"{location} query parameter {parameter_name} must declare a schema")


def _audit_payload_schema(
    *,
    schema: Any,
    location: str,
    root_schema_names: set[str],
    non_component_payload_schemas: list[str],
    generic_payload_refs: list[str],
) -> None:
    if schema is None:
        non_component_payload_schemas.append(f"{location} is missing a schema")
        return

    raw_ref = _raw_schema_ref(schema)
    if raw_ref is not None and _component_schema_ref(schema) is None:
        non_component_payload_schemas.append(f"{location} uses non-component schema ref {raw_ref}")
        return

    schema_ref = _component_schema_ref(schema)
    if schema_ref is None:
        if _requires_component_payload_schema(schema):
            non_component_payload_schemas.append(f"{location} is missing a component schema ref")
        return

    root_schema_names.add(schema_ref)
    full_ref = _raw_schema_ref(schema)
    if full_ref in GENERIC_VENDOR_SCHEMA_REFS:
        generic_payload_refs.append(f"{location} uses {full_ref}")


def _requires_component_payload_schema(schema: Any) -> bool:
    if not isinstance(schema, dict):
        return False
    schema_type = schema.get("type")
    return schema_type in {"object", "array"} or any(key in schema for key in ["oneOf", "anyOf", "allOf"])


def _component_schema_ref(schema: Any) -> str | None:
    raw_ref = _raw_schema_ref(schema)
    if raw_ref is None or not raw_ref.startswith("#/components/schemas/"):
        return None
    return raw_ref.rsplit("/", 1)[-1]


def _raw_schema_ref(schema: Any) -> str | None:
    if not isinstance(schema, dict):
        return None
    schema_ref = schema.get("$ref")
    return schema_ref if isinstance(schema_ref, str) else None


class CloudRouterGatewayOpenApiGenerator:
    """Generate the Cloud Router gateway OpenAPI document for /v1 and vendor APIs."""

    OUTPUT = Path("apps") / "sdkwork-cloudrouter-pc" / "public" / "openapi.json"

    def __init__(self, root: Path, output_path: Path | None = None) -> None:
        self.root = Path(root).resolve()
        self.output_path = (
            Path(output_path).resolve()
            if output_path is not None
            else self.root / self.OUTPUT
        )

    def generate(self) -> dict[str, Any]:
        components = self._components()
        self._normalize_component_schema_descriptions(components)
        paths = self._paths()
        self._canonicalize_official_primary_paths(paths)
        self._complete_external_error_responses(paths, components)
        spec = {
            "openapi": "3.1.2",
            "jsonSchemaDialect": "https://json-schema.org/draft/2020-12/schema",
            "info": {
                "title": "Cloud Router Open API",
                "version": "1.0.0",
                "description": (
                    "Cloud Router Open API exposes OpenAI-compatible /v1 APIs and "
                    "provider-specific APIs for OpenAI, Google Gemini, "
                    "Anthropic Claude, Volcengine Ark, Suno, Kling, "
                    "Vidu, and Nano Banana compatible media providers, plus the "
                    "TypeSafe AI System One decision endpoint."
                ),
            },
            "servers": [
                {"url": "https://api.sdkwork.com", "description": "Production edge gateway"},
                {"url": "http://127.0.0.1:3900", "description": "Local unified edge gateway"},
            ],
            "security": [{"bearerAuth": []}],
            "tags": self._tags(),
            "paths": paths,
            "components": components,
            "x-api-prefix": OPEN_API_PREFIX,
            # Paths under these segments are registered verbatim and must be
            # emitted by SDK generators without the `x-api-prefix` prefix.
            "x-sdkwork-vendor-path-prefixes": vendor_path_prefixes_from_paths(paths),
            "x-router-product": "sdkwork-cloudrouter",
            # OpenAI/Anthropic compatible gateway mirror: protocol-required JSON
            # numbers for timestamps/bytes/seeds (all < 2^53) are exempt from the
            # API_SPEC §13.6 int64-string closure (see API_SPEC §13.6 exemption).
            "x-sdkwork-int64-openai-compat": True,
            # Vendor-protocol mirror: Google (`pageSize`/`pageToken`) and
            # OpenAI (`include[]`) protocol query vocabulary is mirrored
            # verbatim for upstream-client compatibility and is exempt from
            # the API_SPEC §13 lower_snake_case query-parameter closure (see
            # API_SPEC §13 vendor-compat exemption).
            "x-sdkwork-query-parameter-vendor-compat": True,
        }
        self._materialize_public_generic_payload_schemas(spec)
        self._normalize_open_object_extension_maps(components)
        self._normalize_empty_schema_shapes(components)
        self._normalize_openapi_30_nullable_unions(components)
        self._normalize_openapi_30_nullable_types(components)
        self._normalize_component_property_ref_descriptions(components)
        self._normalize_component_schema_descriptions(components)
        self._normalize_component_nested_schema_descriptions(components)
        self._normalize_request_body_descriptions(spec)
        self._normalize_vendor_object_component_closure(spec)
        self._prune_unreachable_schemas(spec)
        return spec

    @staticmethod
    def _path_template_key(path: str) -> str:
        """Compare OpenAPI templates independent of placeholder spelling."""
        output: list[str] = []
        index = 0
        while index < len(path):
            if path[index] == "{":
                end = path.find("}", index)
                if end != -1:
                    output.append("{}")
                    index = end + 1
                    continue
            output.append(path[index])
            index += 1
        return "".join(output)

    def _canonicalize_official_primary_paths(self, paths: dict[str, Any]) -> None:
        """Publish official root paths as primary rows when they are unambiguous.

        The aggregate contract historically namespaced every vendor-native path
        (`/<vendor>/...`). Official vendor SDKs only replace the host, so a
        non-colliding vendor operation must be reachable through its official
        path as the primary OpenAPI/SDK path. Colliding official paths (OpenAI
        `/v1/files` vs Anthropic `/v1/files`, shared `/v1/images/generations`,
        etc.) stay namespaced in the aggregate document because one
        `(path, method)` row cannot describe two different vendor contracts;
        those rows carry `x-sdkwork-official-path-candidate` metadata instead.

        The legacy namespaced path is never lost: moved rows record it in
        `x-sdkwork-legacy-contract-path`, and the runtime keeps accepting it.
        """
        root_keys: set[str] = set()
        for path in paths:
            if official_namespace_of(path) is None:
                root_keys.add(self._path_template_key(path))

        candidates: dict[str, tuple[str, str]] = {}
        official_key_counts: dict[str, int] = {}
        for path in paths:
            namespace = official_namespace_of(path)
            if namespace is None:
                continue
            official_path = official_contract_path_for(path)
            key = self._path_template_key(official_path)
            official_key_counts[key] = official_key_counts.get(key, 0) + 1
            candidates[path] = (namespace, official_path)

        rebuilt: dict[str, Any] = {}
        for path, item in paths.items():
            candidate = candidates.get(path)
            if candidate is None:
                rebuilt[path] = item
                continue
            namespace, official_path = candidate
            key = self._path_template_key(official_path)
            collides = key in root_keys or official_key_counts.get(key, 0) > 1
            target_path = path if collides else official_path
            target_item = item if collides else copy.deepcopy(item)
            target_item["x-sdkwork-vendor-namespace"] = namespace
            for method in ("get", "post", "put", "patch", "delete", "options", "head"):
                operation = target_item.get(method)
                if not isinstance(operation, dict):
                    continue
                operation["x-sdkwork-vendor-namespace"] = namespace
                if collides:
                    operation["x-sdkwork-official-path-candidate"] = official_path
                    operation["x-sdkwork-official-path-collision"] = True
                else:
                    operation["x-sdkwork-official-path"] = official_path
                    operation["x-sdkwork-legacy-contract-path"] = path
            if target_path in rebuilt:
                # Two distinct legacy namespaces collapsed to one path but the
                # collision check above should have kept them namespaced.
                raise ValueError(
                    f"official primary path collision after canonicalization: {target_path}"
                )
            rebuilt[target_path] = target_item
        paths.clear()
        paths.update(rebuilt)

    @staticmethod
    def _complete_external_error_responses(
        paths: dict[str, Any],
        components: dict[str, Any],
    ) -> None:
        schemas = components["schemas"]
        schemas["AnthropicErrorEnvelope"] = {
            "type": "object",
            "required": ["type", "error", "request_id"],
            "properties": {
                "type": {"type": "string", "const": "error", "description": "Anthropic error event type."},
                "request_id": {"type": "string", "description": "Gateway request identifier."},
                "error": {
                    "type": "object",
                    "required": ["type", "message"],
                    "properties": {
                        "type": {"type": "string", "description": "Anthropic error category."},
                        "message": {"type": "string", "description": "Human-readable error message."},
                    },
                    "additionalProperties": True,
                    "description": "Anthropic Messages error details.",
                },
            },
            "additionalProperties": True,
            "description": "Error envelope returned by the Anthropic Messages API.",
        }
        schemas["GoogleGeminiErrorEnvelope"] = {
            "type": "object",
            "required": ["error"],
            "properties": {
                "error": {
                    "type": "object",
                    "required": ["code", "message", "status"],
                    "properties": {
                        "code": {"type": "integer", "description": "HTTP status code returned by Gemini."},
                        "message": {"type": "string", "description": "Human-readable error message."},
                        "status": {"type": "string", "description": "Google RPC status name."},
                        "details": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleGeminiErrorDetail"}, "description": "Structured Google error details."},
                    },
                    "additionalProperties": True,
                    "description": "Google Gemini error details.",
                },
            },
            "additionalProperties": True,
            "description": "Error envelope returned by the Google Gemini API.",
        }
        schemas["ExternalProviderErrorEnvelope"] = {
            "type": "object",
            "additionalProperties": True,
            "description": "Provider-defined JSON error body preserved by the Cloud Router gateway.",
        }
        schemas["LumaErrorEnvelope"] = {
            "type": "object",
            "required": ["detail"],
            "properties": {
                "detail": {
                    "type": "string",
                    "description": "Human-readable Luma Dream Machine API error detail.",
                },
            },
            "description": "Error response defined by the Luma Dream Machine API.",
        }
        schemas["ArkErrorEnvelope"] = {
            "type": "object",
            "required": ["error"],
            "properties": {
                "error": {
                    "type": "object",
                    "required": ["message", "type", "request_id"],
                    "properties": {
                        "code": {"type": "string", "description": "Ark error code."},
                        "message": {"type": "string", "description": "Human-readable Ark error message."},
                        "param": {"type": ["string", "null"], "description": "Request parameter related to the error when available."},
                        "type": {"type": "string", "description": "Ark error type."},
                        "request_id": {"type": "string", "description": "Ark provider request identifier."},
                    },
                    "additionalProperties": True,
                },
            },
            "additionalProperties": True,
            "description": "Error envelope defined by the Volcengine Ark Runtime API.",
        }
        schemas["ByteDanceTtsErrorEnvelope"] = {
            "type": "object",
            "additionalProperties": True,
            "properties": {
                "code": {"type": "integer", "description": "ByteDance OpenSpeech business error code."},
                "message": {"type": "string", "description": "ByteDance OpenSpeech error message."},
                "reqid": {"type": "string", "description": "ByteDance OpenSpeech request identifier."},
            },
            "description": "Error body defined by the ByteDance OpenSpeech TTS API.",
        }
        schemas["GoogleGeminiErrorDetail"] = {
            "type": "object",
            "additionalProperties": True,
            "description": "A structured Google RPC error detail.",
        }

        common_errors = {
            "402": "Gateway rejected the request because the caller has insufficient balance.",
            "403": "Gateway rejected the caller or the provider denied the request.",
            "408": "The request or upstream response timed out.",
            "409": "The request conflicted with a prior operation or provider state.",
            "413": "The request body exceeds a configured size limit.",
            "422": "The gateway or provider could not process the request content.",
            "429": "The caller or provider exceeded a rate limit.",
            "503": "No callable upstream route is currently available.",
            "504": "The upstream provider did not respond before its deadline.",
        }
        protocol_prefixes = (
            ("/v1/", "openai-v1"),
            ("/alibaba/", "alibaba-dashscope-v1"),
            ("/anthropic/", "anthropic-messages"),
            ("/black_forest_labs/", "black-forest-labs-v1"),
            ("/bytedance/", "bytedance-ark-v3"),
            ("/elevenlabs/", "elevenlabs-v1"),
            ("/google/", "google-gemini-v1beta"),
            ("/jimeng/", "jimeng-v1"),
            ("/kling/", "kling-v1"),
            ("/luma_ai/", "luma-dream-machine-v1"),
            ("/minimax/", "minimax-v1"),
            ("/mureka/", "mureka-v1"),
            ("/pixverse/", "pixverse-openapi-v2"),
            ("/runway/", "runway-v1"),
            ("/stability_ai/", "stability-ai-v2beta"),
            ("/suno/", "suno-v1"),
            ("/vidu/", "vidu-v1"),
            ("/volcengine/", "volcengine-v1"),
            ("/xai/", "xai-v1"),
            ("/zhipu/", "zhipu-v4"),
            ("/typesafe/", "typesafe-v1"),
        )
        schema_by_protocol = {
            "openai-v1": "OpenAiErrorEnvelope",
            "anthropic-messages": "AnthropicErrorEnvelope",
            "google-gemini-v1beta": "GoogleGeminiErrorEnvelope",
            "luma-dream-machine-v1": "LumaErrorEnvelope",
            "bytedance-ark-v3": "ArkErrorEnvelope",
            "bytedance-tts-v1": "ByteDanceTtsErrorEnvelope",
            "volcengine-ark-v3": "ArkErrorEnvelope",
        }

        def error_content(schema_ref: str) -> dict[str, Any]:
            return {
                "application/json": {"schema": {"$ref": schema_ref}},
                "*/*": {
                    "schema": {
                        "type": "string",
                        "format": "binary",
                        "description": "Unmodified upstream error body for non-JSON response media types.",
                    }
                },
            }

        for path, path_item in paths.items():
            # SDKWork-owned recharge operations answer the standard
            # `SdkWorkApiResponse` envelope and `application/problem+json`
            # errors; they are not vendor-protocol mirrors, so the OpenAI and
            # provider error envelopes must not be injected into them.
            if path.startswith("/v1/recharge/"):
                continue
            for method, operation in path_item.items():
                if method.startswith("x-") or not isinstance(operation, dict):
                    continue
                # A vendor operation may have been promoted from its legacy
                # `/<vendor>/...` row to the official root path. Its wire
                # protocol is still the vendor's, so derive it from the legacy
                # row recorded on the operation rather than the new path.
                legacy_path = operation.get("x-sdkwork-legacy-contract-path", path)
                protocol_id = next(
                    (
                        protocol
                        for prefix, protocol in protocol_prefixes
                        if legacy_path.startswith(prefix)
                    ),
                    None,
                )
                if protocol_id is None:
                    continue
                schema_name = schema_by_protocol.get(
                    protocol_id, "ExternalProviderErrorEnvelope"
                )
                schema_ref = f"#/components/schemas/{schema_name}"
                # Keep the generator self-contained. The post-generation
                # extension synchronizer also infers these ids, but the
                # canonical OpenAPI authority must carry the same protocol
                # when it is generated directly. ByteDance TTS and
                # Volcengine Ark share a URL prefix with other vendor routes
                # while exposing different error wires.
                inferred_protocol_id = protocol_id
                if legacy_path.startswith("/bytedance/api/v3/tts/unidirectional"):
                    inferred_protocol_id = "bytedance-tts-v1"
                elif legacy_path.startswith("/volcengine/api/v3/") and legacy_path != "/volcengine/api/v3/audio/speech":
                    inferred_protocol_id = "volcengine-ark-v3"
                operation["x-sdkwork-external-protocol-id"] = inferred_protocol_id
                operation_schema_name = schema_by_protocol.get(
                    inferred_protocol_id,
                    "ExternalProviderErrorEnvelope",
                )
                operation_schema_ref = f"#/components/schemas/{operation_schema_name}"
                responses = operation.get("responses")
                if not isinstance(responses, dict):
                    continue
                for status, response in responses.items():
                    if status == "default" or (status.isdigit() and int(status) >= 400):
                        response["content"] = error_content(operation_schema_ref)
                for status, description in common_errors.items():
                    response = responses.setdefault(status, {"description": description})
                    response["description"] = response.get("description") or description
                    response["content"] = error_content(operation_schema_ref)
                responses["default"] = {
                    "description": "Unlisted upstream provider error status and response body.",
                    "content": error_content(operation_schema_ref),
                }

    @staticmethod
    def _prune_unreachable_schemas(spec: dict[str, Any]) -> None:
        components = spec.get("components")
        if not isinstance(components, dict):
            return
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        reachable: set[str] = set()
        pending: list[str] = []

        def collect_refs(node: Any) -> None:
            if isinstance(node, dict):
                raw_ref = node.get("$ref")
                if isinstance(raw_ref, str) and raw_ref.startswith("#/components/schemas/"):
                    schema_name = raw_ref.rsplit("/", 1)[-1]
                    if schema_name not in reachable:
                        reachable.add(schema_name)
                        pending.append(schema_name)
                for value in node.values():
                    collect_refs(value)
            elif isinstance(node, list):
                for value in node:
                    collect_refs(value)

        collect_refs(spec.get("paths", {}))
        while pending:
            schema_name = pending.pop()
            schema = schemas.get(schema_name)
            if schema is not None:
                collect_refs(schema)

        components["schemas"] = {
            schema_name: schema
            for schema_name, schema in schemas.items()
            if schema_name in reachable
        }

    def _normalize_component_schema_descriptions(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        for schema_name, schema in schemas.items():
            if not isinstance(schema, dict):
                continue
            description = schema.get("description")
            if isinstance(description, str) and description.strip():
                continue
            schema["description"] = self._default_schema_description(schema_name)

    def _normalize_component_nested_schema_descriptions(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        for schema_name, schema in schemas.items():
            self._normalize_nested_schema_description(
                schema,
                location=f"#/components/schemas/{schema_name}",
                owner_schema_name=schema_name,
                is_schema_node=True,
            )

    def _normalize_nested_schema_description(
        self,
        node: Any,
        *,
        location: str,
        owner_schema_name: str,
        is_schema_node: bool,
    ) -> None:
        if isinstance(node, dict):
            if is_schema_node and _raw_schema_ref(node) is None and not self._has_description(node):
                node["description"] = self._default_nested_schema_description(
                    location=location,
                    owner_schema_name=owner_schema_name,
                    schema=node,
                )
            for key, value in node.items():
                child_is_schema_node = (
                    (key in {"items", "additionalProperties", "not"} and isinstance(value, dict))
                    or (key in {"oneOf", "anyOf", "allOf"} and isinstance(value, list))
                    or (location.endswith(".properties") and isinstance(value, dict))
                )
                self._normalize_nested_schema_description(
                    value,
                    location=f"{location}.{key}",
                    owner_schema_name=owner_schema_name,
                    is_schema_node=child_is_schema_node,
                )
        elif isinstance(node, list):
            for index, value in enumerate(node):
                self._normalize_nested_schema_description(
                    value,
                    location=f"{location}[{index}]",
                    owner_schema_name=owner_schema_name,
                    is_schema_node=is_schema_node,
                )

    def _normalize_component_property_ref_descriptions(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        for schema_name, schema in schemas.items():
            if not isinstance(schema, dict):
                continue
            self._normalize_union_ref_branch_descriptions(schema, f"#/components/schemas/{schema_name}")
            self._normalize_additional_properties_ref_descriptions(schema, f"#/components/schemas/{schema_name}")
            properties = schema.get("properties")
            if not isinstance(properties, dict):
                continue
            for property_name, property_schema in list(properties.items()):
                if not isinstance(property_schema, dict):
                    continue
                schema_ref = _raw_schema_ref(property_schema)
                if schema_ref is None:
                    continue
                properties[property_name] = {
                    "allOf": [{"$ref": schema_ref}],
                    "description": self._default_property_ref_description(
                        owner_schema_name=schema_name,
                        property_name=property_name,
                        schema_ref=schema_ref,
                    ),
                }

    def _normalize_additional_properties_ref_descriptions(self, node: Any, location: str) -> None:
        if isinstance(node, dict):
            additional_properties = node.get("additionalProperties")
            if isinstance(additional_properties, dict):
                schema_ref = _raw_schema_ref(additional_properties)
                if schema_ref is not None:
                    description = additional_properties.get("description")
                    if not isinstance(description, str) or not description.strip():
                        description = self._default_additional_properties_ref_description(
                            location=location,
                            schema_ref=schema_ref,
                        )
                    node["additionalProperties"] = {
                        "allOf": [{"$ref": schema_ref}],
                        "description": description,
                    }
                elif not self._has_description(additional_properties):
                    additional_properties["description"] = self._default_additional_properties_schema_description(
                        location=location,
                        schema=additional_properties,
                    )
            for key, value in node.items():
                self._normalize_additional_properties_ref_descriptions(value, f"{location}.{key}")
        elif isinstance(node, list):
            for index, value in enumerate(node):
                self._normalize_additional_properties_ref_descriptions(value, f"{location}[{index}]")

    def _normalize_union_ref_branch_descriptions(self, node: Any, location: str) -> None:
        if isinstance(node, dict):
            for union_key in ["oneOf", "anyOf"]:
                branches = node.get(union_key)
                if not isinstance(branches, list):
                    continue
                for index, branch in enumerate(branches):
                    if not isinstance(branch, dict):
                        continue
                    schema_ref = _raw_schema_ref(branch)
                    if schema_ref is None:
                        if not self._has_description(branch):
                            branch["description"] = self._default_union_schema_branch_description(
                                location=f"{location}.{union_key}[{index}]",
                                schema=branch,
                            )
                        continue
                    description = branch.get("description")
                    if not isinstance(description, str) or not description.strip():
                        description = self._default_union_ref_branch_description(
                            location=f"{location}.{union_key}[{index}]",
                            schema_ref=schema_ref,
                        )
                    branches[index] = {
                        "allOf": [{"$ref": schema_ref}],
                        "description": description,
                    }
            for key, value in node.items():
                self._normalize_union_ref_branch_descriptions(value, f"{location}.{key}")
        elif isinstance(node, list):
            for index, value in enumerate(node):
                self._normalize_union_ref_branch_descriptions(value, f"{location}[{index}]")

    def _normalize_openapi_30_nullable_unions(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        schemas.setdefault(
            "ProviderJsonNull",
            {
                "type": "string",
                "nullable": True,
                "enum": [None],
                "description": "Reusable OpenAPI 3.0 nullable JSON null value module.",
            },
        )
        for schema in schemas.values():
            self._replace_null_union_branches(schema)

    def _replace_null_union_branches(self, node: Any) -> None:
        if isinstance(node, dict):
            for union_key in ["oneOf", "anyOf"]:
                branches = node.get(union_key)
                if not isinstance(branches, list):
                    continue
                for index, branch in enumerate(branches):
                    if isinstance(branch, dict) and branch.get("type") == "null":
                        branches[index] = {
                            "$ref": "#/components/schemas/ProviderJsonNull",
                        }

            for value in node.values():
                self._replace_null_union_branches(value)
        elif isinstance(node, list):
            for value in node:
                self._replace_null_union_branches(value)

    def _normalize_openapi_30_nullable_types(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return
        for schema in schemas.values():
            self._ensure_nullable_schema_type(schema)

    def _ensure_nullable_schema_type(self, node: Any) -> None:
        if isinstance(node, dict):
            if node.get("nullable") is True and "type" not in node:
                node["type"] = "object"
            for value in node.values():
                self._ensure_nullable_schema_type(value)
        elif isinstance(node, list):
            for value in node:
                self._ensure_nullable_schema_type(value)

    def _normalize_request_body_descriptions(self, spec: dict[str, Any]) -> None:
        paths = spec.get("paths")
        if not isinstance(paths, dict):
            return

        for path_item in paths.values():
            if not isinstance(path_item, dict):
                continue
            for method, operation in path_item.items():
                if method.startswith("x-") or not isinstance(operation, dict):
                    continue
                request_body = operation.get("requestBody")
                if not isinstance(request_body, dict) or not request_body.get("content"):
                    continue
                if self._has_description(request_body):
                    continue
                request_body["description"] = self._default_request_body_description(operation)

    def _has_description(self, node: dict[str, Any]) -> bool:
        description = node.get("description")
        return isinstance(description, str) and bool(description.strip())

    def _default_property_ref_description(
        self,
        *,
        owner_schema_name: str,
        property_name: str,
        schema_ref: str,
    ) -> str:
        target_schema_name = schema_ref.rsplit("/", 1)[-1]
        owner_label = self._schema_label(owner_schema_name)
        target_label = self._schema_label(target_schema_name)
        property_label = self._field_label(property_name)
        return f"{property_label.capitalize()} field on the {owner_label}, using the {target_label} module."

    def _default_union_ref_branch_description(self, *, location: str, schema_ref: str) -> str:
        target_schema_name = schema_ref.rsplit("/", 1)[-1]
        target_label = self._schema_label(target_schema_name)
        field_label = self._union_field_label(location)
        return f"{field_label.capitalize()} variant using the {target_label} module."

    def _default_union_schema_branch_description(self, *, location: str, schema: dict[str, Any]) -> str:
        field_label = self._union_field_label(location)
        variant_label = self._schema_variant_label(schema)
        return f"{variant_label.capitalize()} accepted by the {field_label} field."

    def _default_request_body_description(self, operation: dict[str, Any]) -> str:
        operation_id = operation.get("operationId")
        if isinstance(operation_id, str) and operation_id.strip():
            operation_label = " ".join(self._identifier_words(operation_id)).lower()
            return f"Typed request payload for the {operation_label} operation."
        summary = operation.get("summary")
        if isinstance(summary, str) and summary.strip():
            return f"Typed request payload for {summary.strip()}."
        return "Typed request payload for this API operation."

    def _default_nested_schema_description(
        self,
        *,
        location: str,
        owner_schema_name: str,
        schema: dict[str, Any],
    ) -> str:
        if location == f"#/components/schemas/{owner_schema_name}":
            return self._default_schema_description(owner_schema_name)
        property_match = re.search(r"\.properties\.([^.[]+)$", location)
        if property_match:
            property_label = self._field_label(property_match.group(1))
            owner_label = self._schema_label(owner_schema_name)
            return f"{property_label.capitalize()} field on the {owner_label} schema."
        if location.endswith(".items"):
            array_label = self._array_item_context_label(location)
            variant_label = self._schema_variant_label(schema)
            return f"{variant_label.capitalize()} used as {array_label} items."
        if ".oneOf[" in location or ".anyOf[" in location or ".allOf[" in location:
            variant_label = self._schema_variant_label(schema)
            return f"{variant_label.capitalize()} used by the {self._union_field_label(location)} field."
        if location.endswith(".additionalProperties"):
            return self._default_additional_properties_schema_description(location=location, schema=schema)
        variant_label = self._schema_variant_label(schema)
        owner_label = self._schema_label(owner_schema_name)
        return f"{variant_label.capitalize()} used by the {owner_label} schema."

    def _array_item_context_label(self, location: str) -> str:
        property_match = re.search(r"\.properties\.([^.[]+)\.items$", location)
        if property_match:
            return self._field_label(property_match.group(1)).lower()
        return "array"

    def _default_additional_properties_ref_description(self, *, location: str, schema_ref: str) -> str:
        target_schema_name = schema_ref.rsplit("/", 1)[-1]
        target_label = self._schema_label(target_schema_name)
        map_label = self._additional_properties_map_label(location)
        return f"Additional {map_label} values using the {target_label} module."

    def _default_additional_properties_schema_description(self, *, location: str, schema: dict[str, Any]) -> str:
        map_label = self._additional_properties_map_label(location)
        variant_label = self._schema_variant_label(schema)
        return f"Additional {map_label} values as a {variant_label}."

    def _additional_properties_map_label(self, location: str) -> str:
        property_match = re.search(r"\.properties\.([^.[]+)$", location)
        if property_match:
            return self._field_label(property_match.group(1)).lower()
        schema_match = re.match(r"#/components/schemas/([^.[]+)$", location)
        if schema_match:
            return self._schema_label(schema_match.group(1))
        return "map"

    def _union_field_label(self, location: str) -> str:
        match = re.search(r"\.properties\.([^.[]+)\.(?:oneOf|anyOf)\[\d+\]$", location)
        if match:
            return self._field_label(match.group(1))
        return "union"

    def _schema_variant_label(self, schema: dict[str, Any]) -> str:
        schema_ref = _raw_schema_ref(schema)
        if schema_ref is not None:
            target_schema_name = schema_ref.rsplit("/", 1)[-1]
            return f"{self._schema_label(target_schema_name)} module variant"

        schema_type = schema.get("type")
        if isinstance(schema_type, str):
            if schema_type == "array":
                return self._array_variant_label(schema)
            return f"{schema_type} variant"
        if "enum" in schema:
            return "enumerated value variant"
        if "properties" in schema or "additionalProperties" in schema:
            return "object variant"
        if "allOf" in schema:
            return "composed schema variant"
        return "schema variant"

    def _array_variant_label(self, schema: dict[str, Any]) -> str:
        items = schema.get("items")
        if isinstance(items, dict):
            item_ref = _raw_schema_ref(items)
            if item_ref is not None:
                item_schema_name = item_ref.rsplit("/", 1)[-1]
                return f"array variant containing {self._schema_label(item_schema_name)} module items"
            item_type = items.get("type")
            if isinstance(item_type, str):
                return f"array variant containing {item_type} items"
            if isinstance(items.get("items"), dict):
                return "array variant containing nested array items"
        return "array variant"

    def _default_schema_description(self, schema_name: str) -> str:
        label = self._schema_label(schema_name)
        if schema_name.startswith("OpenAi"):
            return f"OpenAI-compatible {label} schema exposed by Cloud Router."
        if schema_name.startswith("Google"):
            return f"Google Gemini {label} schema exposed by Cloud Router vendor routing."
        if schema_name.startswith("Anthropic"):
            return f"Anthropic Claude {label} schema exposed by Cloud Router vendor routing."
        if schema_name.startswith("Volcengine"):
            return f"Volcengine Ark {label} schema exposed by Cloud Router vendor routing."
        if schema_name.startswith("Suno"):
            return f"Suno-compatible {label} schema exposed by Cloud Router vendor routing."
        if schema_name.startswith("Kling"):
            return f"Kling-compatible {label} schema exposed by Cloud Router vendor routing."
        if schema_name.startswith("Vidu"):
            return f"Vidu {label} schema exposed by Cloud Router vendor routing."
        if schema_name.startswith("Provider"):
            return f"Reusable provider {label} schema shared by Cloud Router vendor modules."
        return f"{label.capitalize()} schema exposed by Cloud Router."

    def _schema_label(self, schema_name: str) -> str:
        words = self._identifier_words(schema_name)
        replacements = {
            "Ai": "AI",
            "Api": "API",
            "Id": "ID",
            "Json": "JSON",
            "Url": "URL",
            "Uri": "URI",
            "Sdp": "SDP",
        }
        normalized = [replacements.get(word, word) for word in words]
        return " ".join(normalized).lower()

    def _field_label(self, field_name: str) -> str:
        words = self._identifier_words(field_name)
        replacements = {
            "api": "API",
            "id": "ID",
            "json": "JSON",
            "url": "URL",
            "uri": "URI",
            "sdp": "SDP",
        }
        normalized = [replacements.get(word.lower(), word) for word in words]
        return " ".join(normalized)

    def _identifier_words(self, identifier: str) -> list[str]:
        return re.findall(r"[A-Z]+(?=[A-Z][a-z]|\d|$)|[A-Z]?[a-z]+|\d+", identifier.replace("_", " "))

    def _normalize_vendor_object_component_closure(self, spec: dict[str, Any]) -> None:
        audit = audit_vendor_schema_quality(spec)
        schemas = spec.get("components", {}).get("schemas", {})
        if not isinstance(schemas, dict):
            return
        for schema_name in sorted(audit.reachable_schema_names):
            schema = schemas.get(schema_name)
            if not isinstance(schema, dict) or schema.get("type") != "object":
                continue
            if schema.get("additionalProperties") is True or "additionalProperties" not in schema:
                schema["additionalProperties"] = False

    def _normalize_open_object_extension_maps(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        for schema in schemas.values():
            self._replace_open_object_extension_maps(schema)

    def _replace_open_object_extension_maps(self, node: Any) -> None:
        if isinstance(node, dict):
            if node.get("type") == "object" and node.get("additionalProperties") is True:
                node["additionalProperties"] = {"$ref": "#/components/schemas/ProviderJsonValue"}
            for value in node.values():
                self._replace_open_object_extension_maps(value)
        elif isinstance(node, list):
            for item in node:
                self._replace_open_object_extension_maps(item)

    def _normalize_empty_schema_shapes(self, components: dict[str, Any]) -> None:
        schemas = components.get("schemas")
        if not isinstance(schemas, dict):
            return

        openai_json_schema = schemas.get("OpenAiJsonSchema")
        if isinstance(openai_json_schema, dict):
            properties = openai_json_schema.get("properties")
            if isinstance(properties, dict):
                enum_schema = properties.get("enum")
                if isinstance(enum_schema, dict) and enum_schema.get("items") == {}:
                    enum_schema["items"] = {"$ref": "#/components/schemas/ProviderJsonValue"}

        google_empty_response = schemas.get("GoogleEmptyResponse")
        if isinstance(google_empty_response, dict) and google_empty_response.get("properties") == {}:
            google_empty_response["properties"] = {
                "object": {
                    "type": "string",
                    "enum": ["empty"],
                    "description": "Object marker for an empty successful Google response.",
                }
            }
            google_empty_response["required"] = ["object"]

    def _materialize_public_generic_payload_schemas(self, spec: dict[str, Any]) -> None:
        schemas = spec.get("components", {}).get("schemas", {})
        paths = spec.get("paths", {})
        if not isinstance(schemas, dict) or not isinstance(paths, dict):
            return
        schemas.update(self._public_payload_support_schemas())

        for path, path_item in paths.items():
            if not isinstance(path, str) or not isinstance(path_item, dict) or not self._is_public_v1_path(path):
                continue
            if path_item.get("x-sdkwork-vendor-namespace"):
                # Vendor operations promoted to official `/v1/...` roots are
                # still vendor wire contracts, not the OpenAI-compatible
                # public surface that needs generic payload materialization.
                continue
            for method, operation in path_item.items():
                if method.startswith("x-") or not isinstance(operation, dict):
                    continue
                operation_id = operation.get("operationId")
                if not isinstance(operation_id, str) or not operation_id:
                    continue

                request_body = operation.get("requestBody")
                if isinstance(request_body, dict):
                    for content_type, media_type in request_body.get("content", {}).items():
                        if not isinstance(media_type, dict):
                            continue
                        schema = media_type.get("schema")
                        schema_ref = _raw_schema_ref(schema)
                        if schema_ref == "#/components/schemas/JsonObject":
                            schema_name = self._public_request_schema_override(operation_id) or self._operation_schema_name(operation_id, "Request")
                            schemas.setdefault(
                                schema_name,
                                self._public_json_request_schema(
                                    operation_id=operation_id,
                                    path=path,
                                    method=method,
                                    operation=operation,
                                ),
                            )
                            media_type["schema"] = {"$ref": f"#/components/schemas/{schema_name}"}
                        elif schema_ref == "#/components/schemas/ProviderMultipartRequest":
                            schema_name = self._public_multipart_request_schema_override(operation_id) or self._operation_schema_name(operation_id, "MultipartRequest")
                            schemas.setdefault(
                                schema_name,
                                self._public_multipart_request_schema(
                                    operation_id=operation_id,
                                    path=path,
                                    operation=operation,
                                ),
                            )
                            media_type["schema"] = {"$ref": f"#/components/schemas/{schema_name}"}

                for status, response in operation.get("responses", {}).items():
                    if not isinstance(response, dict):
                        continue
                    for content_type, media_type in response.get("content", {}).items():
                        if not isinstance(media_type, dict):
                            continue
                        schema_ref = _raw_schema_ref(media_type.get("schema"))
                        if schema_ref != "#/components/schemas/JsonObject":
                            continue
                        schema_name = self._public_response_schema_override(operation_id) or self._operation_schema_name(operation_id, "Response")
                        schemas.setdefault(
                            schema_name,
                            self._public_json_response_schema(
                                operation_id=operation_id,
                                path=path,
                                method=method,
                                status=status,
                                operation=operation,
                                schemas=schemas,
                            ),
                        )
                        media_type["schema"] = {"$ref": f"#/components/schemas/{schema_name}"}

    def _public_request_schema_override(self, operation_id: str) -> str | None:
        return {
            "createCompletion": "OpenAiCompletionCreateRequest",
            "createModeration": "OpenAiModerationCreateRequest",
            "countResponseInputTokens": "OpenAiResponseInputTokenCountRequest",
            "compactResponse": "OpenAiResponseCompactRequest",
            "modifyChatCompletion": "OpenAiChatCompletionUpdateRequest",
            "createVideo": "OpenAiVideoCreateRequest",
            "createVideoCharacter": "OpenAiVideoCharacterCreateRequest",
            "editVideo": "OpenAiVideoEditRequest",
            "extendVideo": "OpenAiVideoExtendRequest",
            "remixVideo": "OpenAiVideoRemixRequest",
            "createSpeech": "OpenAiSpeechCreateRequest",
            "createVoice": "OpenAiVoiceCreateRequest",
            "createVoiceConsent": "OpenAiVoiceConsentCreateRequest",
            "updateVoiceConsent": "OpenAiVoiceConsentUpdateRequest",
            "createContainer": "OpenAiContainerCreateRequest",
            "createVectorStore": "OpenAiVectorStoreCreateRequest",
            "modifyVectorStore": "OpenAiVectorStoreUpdateRequest",
            "searchVectorStore": "OpenAiVectorStoreSearchRequest",
            "modifyVectorStoreFile": "OpenAiVectorStoreFileUpdateRequest",
            "createThread": "OpenAiThreadCreateRequest",
            "createThreadAndRun": "OpenAiThreadAndRunCreateRequest",
            "modifyThread": "OpenAiThreadUpdateRequest",
            "modifyMessage": "OpenAiThreadMessageUpdateRequest",
            "modifyRun": "OpenAiRunUpdateRequest",
            "submitRunToolOutputs": "OpenAiRunSubmitToolOutputsRequest",
            "createBatch": "OpenAiBatchCreateRequest",
            "createVectorStoreFile": "OpenAiVectorStoreFileCreateRequest",
            "createVectorStoreFileBatch": "OpenAiVectorStoreFileBatchCreateRequest",
            "createAssistant": "OpenAiAssistantCreateRequest",
            "modifyAssistant": "OpenAiAssistantUpdateRequest",
            "createMessage": "OpenAiThreadMessageCreateRequest",
            "createRun": "OpenAiRunCreateRequest",
            "createUpload": "OpenAiUploadCreateRequest",
            "completeUpload": "OpenAiUploadCompleteRequest",
            "createRealtimeClientSecret": "OpenAiRealtimeClientSecretCreateRequest",
            "createRealtimeCall": "OpenAiRealtimeCallCreateRequest",
            "acceptRealtimeCall": "OpenAiRealtimeCallActionRequest",
            "hangupRealtimeCall": "OpenAiRealtimeCallActionRequest",
            "referRealtimeCall": "OpenAiRealtimeCallReferRequest",
            "rejectRealtimeCall": "OpenAiRealtimeCallRejectRequest",
            "createRealtimeSession": "OpenAiRealtimeSessionCreateRequest",
            "createRealtimeTranscriptionSession": "OpenAiRealtimeTranscriptionSessionCreateRequest",
            "createRealtimeTranslationSession": "OpenAiRealtimeTranslationSessionCreateRequest",
            "searchWeb": "OpenAiDeepSeekWebSearchRequest",
            "fetchWeb": "OpenAiDeepSeekWebFetchRequest",
        }.get(operation_id)

    def _public_multipart_request_schema_override(self, operation_id: str) -> str | None:
        return {
            "createVideoCharacter": "OpenAiVideoCharacterMultipartRequest",
            "createVoice": "OpenAiVoiceCreateMultipartRequest",
            "createContainerFile": "OpenAiContainerFileCreateMultipartRequest",
        }.get(operation_id)

    def _public_response_schema_override(self, operation_id: str) -> str | None:
        return {
            "createCompletion": "OpenAiCompletion",
            "createModeration": "OpenAiModeration",
            "countResponseInputTokens": "OpenAiResponseInputTokenCount",
            "compactResponse": "OpenAiResponse",
            "retrieveResponse": "OpenAiResponse",
            "cancelResponse": "OpenAiResponse",
            "listResponseInputItems": "OpenAiResponseInputItemList",
            "listChatCompletions": "OpenAiChatCompletionList",
            "retrieveChatCompletion": "OpenAiChatCompletion",
            "modifyChatCompletion": "OpenAiChatCompletion",
            "listChatCompletionMessages": "OpenAiChatCompletionMessageList",
            "createImage": "OpenAiImageList",
            "createImageEdit": "OpenAiImageList",
            "createImageVariation": "OpenAiImageList",
            "listVideos": "OpenAiVideoList",
            "createVideo": "OpenAiVideo",
            "createVideoCharacter": "OpenAiVideoCharacter",
            "retrieveVideoCharacter": "OpenAiVideoCharacter",
            "editVideo": "OpenAiVideo",
            "extendVideo": "OpenAiVideo",
            "retrieveVideo": "OpenAiVideo",
            "remixVideo": "OpenAiVideo",
            "listVoices": "OpenAiVoiceList",
            "createVoice": "OpenAiVoice",
            "retrieveVoice": "OpenAiVoice",
            "listVoiceConsents": "OpenAiVoiceConsentList",
            "createVoiceConsent": "OpenAiVoiceConsent",
            "retrieveVoiceConsent": "OpenAiVoiceConsent",
            "updateVoiceConsent": "OpenAiVoiceConsent",
            "createTranscription": "OpenAiAudioTranscription",
            "createTranslation": "OpenAiAudioTranslation",
            "listFiles": "OpenAiFileList",
            "uploadFile": "OpenAiFile",
            "retrieveFile": "OpenAiFile",
            "listContainers": "OpenAiContainerList",
            "createContainer": "OpenAiContainer",
            "retrieveContainer": "OpenAiContainer",
            "listContainerFiles": "OpenAiContainerFileList",
            "createContainerFile": "OpenAiContainerFile",
            "retrieveContainerFile": "OpenAiContainerFile",
            "listVectorStores": "OpenAiVectorStoreList",
            "createVectorStore": "OpenAiVectorStore",
            "retrieveVectorStore": "OpenAiVectorStore",
            "modifyVectorStore": "OpenAiVectorStore",
            "searchVectorStore": "OpenAiVectorStoreSearchResponse",
            "listVectorStoreFiles": "OpenAiVectorStoreFileList",
            "createVectorStoreFile": "OpenAiVectorStoreFile",
            "retrieveVectorStoreFile": "OpenAiVectorStoreFile",
            "modifyVectorStoreFile": "OpenAiVectorStoreFile",
            "createVectorStoreFileBatch": "OpenAiVectorStoreFileBatch",
            "retrieveVectorStoreFileBatch": "OpenAiVectorStoreFileBatch",
            "cancelVectorStoreFileBatch": "OpenAiVectorStoreFileBatch",
            "listVectorStoreFileBatchFiles": "OpenAiVectorStoreFileList",
            "listBatches": "OpenAiBatchList",
            "createBatch": "OpenAiBatch",
            "retrieveBatch": "OpenAiBatch",
            "cancelBatch": "OpenAiBatch",
            "listAssistants": "OpenAiAssistantList",
            "createAssistant": "OpenAiAssistant",
            "retrieveAssistant": "OpenAiAssistant",
            "modifyAssistant": "OpenAiAssistant",
            "createThread": "OpenAiThread",
            "createThreadAndRun": "OpenAiRun",
            "retrieveThread": "OpenAiThread",
            "modifyThread": "OpenAiThread",
            "listMessages": "OpenAiThreadMessageList",
            "createMessage": "OpenAiThreadMessage",
            "retrieveMessage": "OpenAiThreadMessage",
            "modifyMessage": "OpenAiThreadMessage",
            "listRuns": "OpenAiRunList",
            "createRun": "OpenAiRun",
            "retrieveRun": "OpenAiRun",
            "modifyRun": "OpenAiRun",
            "cancelRun": "OpenAiRun",
            "submitRunToolOutputs": "OpenAiRun",
            "listRunSteps": "OpenAiRunStepList",
            "retrieveRunStep": "OpenAiRunStep",
            "createUpload": "OpenAiUpload",
            "completeUpload": "OpenAiUpload",
            "cancelUpload": "OpenAiUpload",
            "addUploadPartExplicit": "OpenAiUploadPart",
            "createRealtimeClientSecret": "OpenAiRealtimeClientSecret",
            "acceptRealtimeCall": "OpenAiRealtimeCall",
            "hangupRealtimeCall": "OpenAiRealtimeCall",
            "referRealtimeCall": "OpenAiRealtimeCall",
            "rejectRealtimeCall": "OpenAiRealtimeCall",
            "createRealtimeSession": "OpenAiRealtimeSession",
            "createRealtimeTranscriptionSession": "OpenAiRealtimeTranscriptionSession",
            "createRealtimeTranslationSession": "OpenAiRealtimeTranslationSession",
            "searchWeb": "OpenAiDeepSeekWebSearchResponse",
            "fetchWeb": "OpenAiDeepSeekWebFetchResponse",
        }.get(operation_id)

    def _is_public_v1_path(self, path: str) -> bool:
        return path == "/v1" or path.startswith("/v1/")

    def _operation_schema_name(self, operation_id: str, suffix: str) -> str:
        words = re.findall(r"[A-Z]+(?=[A-Z][a-z]|\d|$)|[A-Z]?[a-z]+|\d+", operation_id)
        return "".join(word[:1].upper() + word[1:] for word in words) + suffix

    def _public_json_request_schema(
        self,
        *,
        operation_id: str,
        path: str,
        method: str,
        operation: dict[str, Any],
    ) -> dict[str, Any]:
        properties = self._public_request_properties(operation_id=operation_id, path=path, operation=operation)
        schema: dict[str, Any] = {
            "type": "object",
            "description": (
                f"Named OpenAI-compatible JSON request payload for the {operation_id} operation."
            ),
            "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "properties": properties,
        }
        required = self._public_request_required(operation_id=operation_id, properties=properties)
        if required:
            schema["required"] = required
        return schema

    def _public_multipart_request_schema(
        self,
        *,
        operation_id: str,
        path: str,
        operation: dict[str, Any],
    ) -> dict[str, Any]:
        properties = self._public_multipart_request_properties(operation_id=operation_id, path=path)
        schema: dict[str, Any] = {
            "type": "object",
            "description": (
                f"Named OpenAI-compatible multipart form-data request payload for the {operation_id} operation."
            ),
            "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "properties": properties,
        }
        required = self._public_multipart_request_required(operation_id=operation_id, properties=properties)
        if required:
            schema["required"] = required
        return schema

    def _public_json_response_schema(
        self,
        *,
        operation_id: str,
        path: str,
        method: str,
        status: str,
        operation: dict[str, Any],
        schemas: dict[str, Any],
    ) -> dict[str, Any]:
        if self._is_public_list_response(operation_id=operation_id, path=path):
            item_schema_name = self._operation_schema_name(operation_id, "Item")
            schemas.setdefault(
                item_schema_name,
                self._public_response_item_schema(operation_id=operation_id, path=path, operation=operation),
            )
            return {
                "type": "object",
                "description": (
                    f"Named OpenAI-compatible list response payload for the {operation_id} operation."
                ),
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["object", "data"],
                "properties": {
                    "object": {"type": "string", "enum": ["list"], "description": "Object type, normally list."},
                    "data": {
                        "type": "array",
                        "items": {"$ref": f"#/components/schemas/{item_schema_name}"},
                        "description": "Objects in the returned page.",
                    },
                    "first_id": {"type": "string", "nullable": True, "description": "Identifier of the first object in this page when provided."},
                    "last_id": {"type": "string", "nullable": True, "description": "Identifier of the last object in this page when provided."},
                    "has_more": {"type": "boolean", "description": "Whether additional pages are available."},
                    "next_page": {"type": "string", "nullable": True, "description": "Provider pagination cursor for the next page when provided."},
                },
            }

        return {
            "type": "object",
            "description": (
                f"Named OpenAI-compatible JSON response payload for the {operation_id} operation."
            ),
            "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "properties": self._public_response_properties(operation_id=operation_id, path=path, operation=operation),
        }

    def _public_response_item_schema(
        self,
        *,
        operation_id: str,
        path: str,
        operation: dict[str, Any],
    ) -> dict[str, Any]:
        return {
            "type": "object",
            "description": f"Item module returned inside the {operation_id} list response.",
            "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "properties": self._public_response_properties(operation_id=operation_id, path=path, operation=operation),
        }

    def _is_public_list_response(self, *, operation_id: str, path: str) -> bool:
        return operation_id.startswith("list") or operation_id.endswith("Usage")

    def _public_request_properties(
        self,
        *,
        operation_id: str,
        path: str,
        operation: dict[str, Any],
    ) -> dict[str, Any]:
        properties: dict[str, Any] = {}
        lower_id = operation_id.lower()
        tag = operation.get("tags", [""])[0] if isinstance(operation.get("tags"), list) else ""

        if operation_id == "createCompletion":
            properties.update({
                "model": self._string_schema("Model id or Cloud Router catalog key routed to a provider account."),
                "prompt": {
                    "oneOf": [
                        {"type": "string"},
                        {"type": "array", "items": {"type": "string"}},
                        {"type": "array", "items": {"type": "integer"}},
                        {"type": "array", "items": {"type": "array", "items": {"type": "integer"}}},
                    ],
                    "description": "Prompt text, prompt array, token array, or token-array batch to complete.",
                },
                "suffix": self._string_schema("Suffix inserted after the generated completion when supported."),
                "max_tokens": self._integer_schema("Maximum number of tokens to generate."),
                "temperature": self._number_schema("Sampling temperature between 0 and 2."),
                "top_p": self._number_schema("Nucleus sampling probability mass."),
                "n": self._integer_schema("Number of completion choices to generate."),
                "stream": self._boolean_schema("Whether to stream completion chunks."),
                "logprobs": self._integer_schema("Number of token log probabilities to return."),
                "echo": self._boolean_schema("Whether to echo the prompt in the response."),
                "stop": self._stop_schema(),
                "presence_penalty": self._number_schema("Penalty applied to tokens based on whether they appear in the prompt."),
                "frequency_penalty": self._number_schema("Penalty applied to repeated tokens."),
                "best_of": self._integer_schema("Number of server-side completions to generate before selecting the best result."),
                "logit_bias": self._number_map_schema("Token bias map keyed by token id."),
                "user": self._string_schema("End-user identifier forwarded to compatible upstreams."),
                "seed": self._integer_schema("Best-effort deterministic sampling seed.", format_="int64"),
            })
            return properties

        if operation_id == "createModeration":
            properties.update({
                "model": self._string_schema("Moderation model id or Cloud Router catalog key."),
                "input": self._text_or_array_schema("Text or multimodal input to classify."),
            })
            return properties

        if "response" in lower_id:
            properties.update({
                "model": self._string_schema("Model id or Cloud Router catalog key routed to a provider account."),
                "input": self._json_value_schema("Responses API input payload or conversation state."),
                "instructions": self._string_schema("System or developer instructions for the response."),
                "include": self._string_array_schema("Additional response fields to include."),
                "metadata": self._metadata_schema("Developer-defined metadata attached to the response."),
                "previous_response_id": self._string_schema("Previous response identifier for chained responses."),
                "stream": self._boolean_schema("Whether to stream response events."),
            })
            return properties

        if tag == "Videos":
            properties.update({
                "model": self._string_schema("Video model id or Cloud Router catalog key."),
                "prompt": self._string_schema("Text prompt describing the requested video output."),
                "image": self._json_value_schema("Source image reference, URL, file id, or provider-specific image payload."),
                "video": self._json_value_schema("Source video reference, URL, file id, or provider-specific video payload."),
                "character": self._json_value_schema("Reusable video character reference or configuration."),
                "seconds": self._integer_schema("Requested duration in seconds."),
                "size": self._string_schema("Requested video size or resolution."),
                "metadata": self._metadata_schema("Developer-defined metadata attached to the video request."),
            })
            return properties

        if tag == "Audio":
            properties.update({
                "model": self._string_schema("Audio model id or Cloud Router catalog key."),
                "input": self._text_or_array_schema("Text, audio, or provider-compatible input payload."),
                "voice": self._string_schema("Voice identifier used for speech or voice generation."),
                "name": self._string_schema("Human-readable voice or consent name."),
                "description": self._string_schema("Human-readable description for the voice resource."),
                "response_format": self._string_schema("Requested audio or transcript response format."),
                "speed": self._number_schema("Speech speed multiplier when supported."),
                "metadata": self._metadata_schema("Developer-defined metadata for the audio resource."),
            })
            return properties

        if tag == "Vector Stores":
            properties.update({
                "name": self._string_schema("Human-readable vector store name."),
                "file_id": self._string_schema("File identifier to attach to the vector store."),
                "file_ids": self._string_array_schema("File identifiers to attach to the vector store."),
                "query": self._text_or_array_schema("Search query text or structured query payload."),
                "filters": self._json_value_schema("Structured metadata filters for the vector store search."),
                "max_num_results": self._integer_schema("Maximum number of search results to return."),
                "ranking_options": self._json_value_schema("Ranking options forwarded to compatible upstreams."),
                "attributes": self._metadata_schema("File attributes used by vector store filters."),
                "metadata": self._metadata_schema("Developer-defined vector store metadata."),
            })
            return properties

        if tag == "Assistants":
            properties.update({
                "model": self._string_schema("Assistant or run model id."),
                "assistant_id": self._string_schema("Assistant identifier used by the run."),
                "thread_id": self._string_schema("Thread identifier used by the run."),
                "role": self._string_schema("Message role, such as user or assistant."),
                "content": self._json_value_schema("Message, thread, or assistant content payload."),
                "instructions": self._string_schema("Instructions applied to the assistant or run."),
                "tools": self._json_array_schema("Tool definitions available to the assistant or run."),
                "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                "tool_outputs": self._json_array_schema("Tool outputs submitted to a run."),
                "metadata": self._metadata_schema("Developer-defined metadata for the assistant resource."),
            })
            return properties

        if tag == "Batches":
            properties.update({
                "input_file_id": self._string_schema("Uploaded file identifier containing batch input requests."),
                "endpoint": self._string_schema("OpenAI-compatible endpoint that processes the batch."),
                "completion_window": self._string_schema("Time window in which the batch should be processed."),
                "metadata": self._metadata_schema("Developer-defined batch metadata."),
            })
            return properties

        if tag == "Containers":
            properties.update({
                "name": self._string_schema("Human-readable container name."),
                "file_id": self._string_schema("File identifier to attach to the container."),
                "metadata": self._metadata_schema("Developer-defined container metadata."),
            })
            return properties

        if tag == "Uploads":
            properties.update({
                "bytes": self._integer_schema("Total number of bytes in the file being uploaded.", format_="int64"),
                "filename": self._string_schema("Name of the file being uploaded."),
                "mime_type": self._string_schema("MIME type of the file being uploaded."),
                "purpose": self._string_schema("OpenAI-compatible file purpose."),
                "part_ids": self._string_array_schema("Ordered upload part identifiers used to complete the upload."),
                "md5": self._string_schema("Optional MD5 checksum for completed upload bytes."),
            })
            return properties

        if tag == "Realtime":
            properties.update({
                "model": self._string_schema("Realtime model id or Cloud Router catalog key."),
                "modalities": self._string_array_schema("Realtime modalities requested by the session."),
                "instructions": self._string_schema("Realtime session instructions."),
                "voice": self._string_schema("Voice identifier for realtime audio output."),
                "sdp": self._string_schema("WebRTC SDP offer or answer payload."),
                "session": self._json_value_schema("Realtime session configuration."),
                "metadata": self._metadata_schema("Developer-defined realtime metadata."),
            })
            return properties

        properties["metadata"] = self._metadata_schema("Developer-defined metadata for the request.")
        return properties

    def _public_request_required(self, *, operation_id: str, properties: dict[str, Any]) -> list[str]:
        required_by_operation = {
            "createCompletion": ["model", "prompt"],
            "createModeration": ["model", "input"],
            "createSpeech": ["model", "input", "voice"],
            "createUpload": ["bytes", "filename", "mime_type", "purpose"],
            "completeUpload": ["part_ids"],
            "createBatch": ["input_file_id", "endpoint", "completion_window"],
        }
        return [name for name in required_by_operation.get(operation_id, []) if name in properties]

    def _public_multipart_request_properties(self, *, operation_id: str, path: str) -> dict[str, Any]:
        properties: dict[str, Any] = {
            "file": {"type": "string", "format": "binary", "description": "Binary file payload for this multipart request."},
            "metadata": self._json_string_schema("JSON-serialized metadata or provider-specific form fields."),
        }
        if "container" in path:
            properties["purpose"] = self._string_schema("Container file purpose when required by the selected upstream.")
        if "voices" in path:
            properties["name"] = self._string_schema("Human-readable voice name.")
            properties["description"] = self._string_schema("Human-readable voice description.")
        if "videos/characters" in path:
            properties["name"] = self._string_schema("Human-readable character name.")
            properties["description"] = self._string_schema("Human-readable character description.")
            properties["image"] = {"type": "string", "format": "binary", "description": "Character reference image when required by the selected upstream."}
        return properties

    def _public_multipart_request_required(self, *, operation_id: str, properties: dict[str, Any]) -> list[str]:
        if "file" in properties:
            return ["file"]
        return []

    def _public_response_properties(
        self,
        *,
        operation_id: str,
        path: str,
        operation: dict[str, Any],
    ) -> dict[str, Any]:
        tag = operation.get("tags", [""])[0] if isinstance(operation.get("tags"), list) else ""
        properties: dict[str, Any] = {
            "id": self._string_schema("Resource identifier returned by the selected upstream."),
            "object": self._string_schema("OpenAI-compatible object type."),
            "created": self._integer_schema("Unix timestamp in seconds when the object was created.", format_="int64"),
            "created_at": self._integer_schema("Unix timestamp in seconds when the object was created.", format_="int64"),
            "status": self._string_schema("Current resource status when returned by the selected upstream."),
            "metadata": self._metadata_schema("Developer-defined or provider-returned metadata."),
        }

        if operation_id == "createCompletion":
            properties.update({
                "model": self._string_schema("Model id used by the completion."),
                "choices": {
                    "type": "array",
                    "items": {"$ref": "#/components/schemas/CreateCompletionChoice"},
                    "description": "Generated completion choices.",
                },
                "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
                "system_fingerprint": self._string_schema("Backend fingerprint used to debug deterministic sampling changes."),
            })
            return properties

        if operation_id == "createModeration":
            properties.update({
                "model": self._string_schema("Moderation model used by the upstream."),
                "results": self._json_array_schema("Moderation classification results."),
            })
            return properties

        if tag in {"Responses", "Chat", "Assistants"}:
            properties.update({
                "model": self._string_schema("Model id used by the response."),
                "output": self._json_array_schema("Output items returned by the model."),
                "content": self._json_value_schema("Message or item content returned by the upstream."),
                "role": self._string_schema("Message role when the object represents a message."),
                "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
            })
        elif tag == "Images":
            properties.update({
                "data": self._json_array_schema("Generated or edited image records."),
                "created": self._integer_schema("Unix timestamp in seconds when images were created.", format_="int64"),
            })
        elif tag == "Videos":
            properties.update({
                "model": self._string_schema("Video model used by the upstream."),
                "video": self._json_value_schema("Generated video payload or provider-specific video record."),
                "url": self._string_schema("Generated video URL when returned by the upstream.", format_="uri"),
            })
        elif tag == "Audio":
            properties.update({
                "text": self._string_schema("Transcript or translated text when returned by the upstream."),
                "url": self._string_schema("Audio URL when returned by the upstream.", format_="uri"),
                "voice": self._string_schema("Voice identifier used by the upstream."),
            })
        elif tag == "Files":
            properties.update({
                "filename": self._string_schema("Uploaded or returned file name."),
                "purpose": self._string_schema("OpenAI-compatible file purpose."),
                "bytes": self._integer_schema("File size in bytes.", format_="int64"),
            })
        elif tag == "Vector Stores":
            properties.update({
                "name": self._string_schema("Human-readable vector store name."),
                "file_id": self._string_schema("Vector store file identifier."),
                "file_ids": self._string_array_schema("File identifiers attached to the vector store or batch."),
                "usage_bytes": self._integer_schema("Vector store storage usage in bytes.", format_="int64"),
            })
        elif tag == "Batches":
            properties.update({
                "endpoint": self._string_schema("Endpoint processed by the batch."),
                "input_file_id": self._string_schema("Input file identifier processed by the batch."),
                "output_file_id": self._string_schema("Output file identifier produced by the batch."),
                "error_file_id": self._string_schema("Error file identifier produced by the batch."),
            })
        elif tag == "Containers":
            properties.update({
                "name": self._string_schema("Human-readable container name."),
                "filename": self._string_schema("Container file name."),
                "bytes": self._integer_schema("Container file size in bytes.", format_="int64"),
            })
        elif tag == "Uploads":
            properties.update({
                "bytes": self._integer_schema("Intended upload byte count.", format_="int64"),
                "filename": self._string_schema("Upload filename."),
                "purpose": self._string_schema("OpenAI-compatible upload purpose."),
                "expires_at": self._integer_schema("Unix timestamp in seconds when the upload expires.", format_="int64"),
                "file": self._json_value_schema("Created file object returned after upload completion."),
                "upload_id": self._string_schema("Upload identifier associated with an upload part."),
            })
        elif tag == "Realtime":
            properties.update({
                "client_secret": self._json_value_schema("Ephemeral client secret returned for browser or realtime clients."),
                "session": self._json_value_schema("Realtime session object returned by the upstream."),
                "call_id": self._string_schema("Realtime call identifier."),
                "sdp": self._string_schema("WebRTC SDP payload when returned as JSON."),
            })
        return properties

    def _public_payload_support_schemas(self) -> dict[str, Any]:
        schemas = {
            "CreateCompletionChoice": {
                "type": "object",
                "description": "Single choice returned by the legacy OpenAI-compatible completions API.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "text": self._string_schema("Generated completion text."),
                    "index": self._integer_schema("Choice index in the returned choices array."),
                    "logprobs": {"$ref": "#/components/schemas/CreateCompletionLogprobs"},
                    "finish_reason": self._string_schema("Reason generation finished, such as stop, length, or content_filter."),
                },
            },
            "CreateCompletionLogprobs": {
                "type": "object",
                "description": "Token log probability details returned for a completion choice.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "text_offset": {"type": "array", "items": {"type": "integer"}, "description": "Character offsets for returned tokens."},
                    "token_logprobs": {"type": "array", "items": {"type": "number"}, "description": "Log probabilities for returned tokens."},
                    "tokens": {"type": "array", "items": {"type": "string"}, "description": "Generated or echoed token strings."},
                    "top_logprobs": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderJsonObject"}, "description": "Most likely token candidates and their log probabilities."},
                },
            },
            "OpenAiFileReferenceInput": {
                "oneOf": [
                    {"type": "string"},
                    {"$ref": "#/components/schemas/OpenAiFileReferenceObject"},
                    {"$ref": "#/components/schemas/ProviderJsonValue"},
                ],
                "description": "Reusable OpenAI-compatible file input reference accepted by JSON request bodies.",
            },
            "OpenAiFileReferenceObject": {
                "type": "object",
                "description": "Structured file reference used when a JSON endpoint accepts uploaded, hosted, or inline file input.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "file_id": self._string_schema("Uploaded file identifier."),
                    "url": self._string_schema("Hosted file URL or data URL."),
                    "filename": self._string_schema("Input filename when sending inline file data."),
                    "file_data": self._string_schema("Inline base64 or provider-compatible file data."),
                    "mime_type": self._string_schema("MIME type of the referenced file."),
                },
            },
            "OpenAiImageReferenceInput": {
                "oneOf": [
                    {"type": "string"},
                    {"$ref": "#/components/schemas/OpenAiImageReferenceObject"},
                    {"$ref": "#/components/schemas/OpenAiFileReferenceInput"},
                ],
                "description": "Reusable OpenAI-compatible image input reference accepted by JSON request bodies.",
            },
            "OpenAiImageReferenceObject": {
                "type": "object",
                "description": "Structured image reference used when JSON image APIs accept URL, file id, inline, or provider-specific image input.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "file_id": self._string_schema("Uploaded file identifier for the source image."),
                    "url": self._string_schema("Hosted image URL or data URL."),
                    "b64_json": self._string_schema("Base64-encoded image bytes."),
                    "mime_type": self._string_schema("Image MIME type."),
                    "detail": self._string_schema("Image detail preference when supported."),
                },
            },
            "OpenAiImageReferenceInputList": {
                "oneOf": [
                    {"$ref": "#/components/schemas/OpenAiImageReferenceInput"},
                    {
                        "type": "array",
                        "items": {"$ref": "#/components/schemas/OpenAiImageReferenceInput"},
                    },
                ],
                "description": "Single image input reference or ordered list of image input references.",
            },
            "OpenAiBinaryFilePart": {
                "type": "string",
                "format": "binary",
                "description": "Binary file part in a multipart/form-data request.",
            },
        }
        schemas.update(self._openai_completion_resource_schemas())
        schemas.update(self._openai_moderation_resource_schemas())
        schemas.update(self._deepseek_web_tool_resource_schemas())
        schemas.update(self._openai_response_resource_schemas())
        schemas.update(self._openai_chat_resource_schemas())
        schemas.update(self._openai_image_resource_schemas())
        schemas.update(self._openai_video_resource_schemas())
        schemas.update(self._openai_audio_resource_schemas())
        schemas.update(self._openai_file_resource_schemas())
        schemas.update(self._openai_container_resource_schemas())
        schemas.update(self._openai_vector_store_resource_schemas())
        schemas.update(self._openai_batch_resource_schemas())
        schemas.update(self._openai_assistant_resource_schemas())
        schemas.update(self._openai_upload_resource_schemas())
        schemas.update(self._openai_realtime_resource_schemas())
        return schemas

    def _openai_list_schema(self, name: str, item_schema_name: str) -> dict[str, Any]:
        return {
            "type": "object",
            "description": f"OpenAI-compatible paginated list of {name}.",
            "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "required": ["object", "data"],
            "properties": {
                "object": {"type": "string", "enum": ["list"], "description": "Object type, normally list."},
                "data": {
                    "type": "array",
                    "items": {"$ref": f"#/components/schemas/{item_schema_name}"},
                    "description": f"{name.capitalize()} in the returned page.",
                },
                "first_id": {"type": "string", "nullable": True, "description": "Identifier of the first object in this page when provided."},
                "last_id": {"type": "string", "nullable": True, "description": "Identifier of the last object in this page when provided."},
                "has_more": {"type": "boolean", "description": "Whether additional pages are available."},
            },
        }

    def _openai_completion_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiCompletionCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a legacy text completion.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["model", "prompt"],
                "properties": {
                    "model": self._string_schema("Model id or Cloud Router catalog key routed to a provider account."),
                    "prompt": {
                        "oneOf": [
                            {"type": "string"},
                            {"type": "array", "items": {"type": "string"}},
                            {"type": "array", "items": {"type": "integer"}},
                            {"type": "array", "items": {"type": "array", "items": {"type": "integer"}}},
                        ],
                        "description": "Prompt text, prompt array, token array, or token-array batch to complete.",
                    },
                    "suffix": self._string_schema("Suffix inserted after the generated completion when supported."),
                    "max_tokens": self._integer_schema("Maximum number of tokens to generate."),
                    "temperature": self._number_schema("Sampling temperature between 0 and 2."),
                    "top_p": self._number_schema("Nucleus sampling probability mass."),
                    "n": self._integer_schema("Number of completion choices to generate."),
                    "stream": self._boolean_schema("Whether to stream completion chunks."),
                    "stream_options": {"$ref": "#/components/schemas/OpenAiStreamOptions"},
                    "logprobs": self._integer_schema("Number of token log probabilities to return."),
                    "echo": self._boolean_schema("Whether to echo the prompt in the response."),
                    "stop": self._stop_schema(),
                    "presence_penalty": self._number_schema("Penalty applied to tokens based on whether they appear in the prompt."),
                    "frequency_penalty": self._number_schema("Penalty applied to repeated tokens."),
                    "best_of": self._integer_schema("Number of server-side completions to generate before selecting the best result."),
                    "logit_bias": self._number_map_schema("Token bias map keyed by token id."),
                    "user": self._string_schema("End-user identifier forwarded to compatible upstreams."),
                    "seed": self._integer_schema("Best-effort deterministic sampling seed.", format_="int64"),
                },
            },
            "OpenAiCompletion": {
                "type": "object",
                "description": "OpenAI-compatible legacy text completion response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created", "model", "choices"],
                "properties": {
                    "id": self._string_schema("Completion identifier."),
                    "object": self._string_schema("Object type, normally text_completion.", enum=["text_completion"]),
                    "created": self._integer_schema("Unix timestamp in seconds when the completion was created.", format_="int64"),
                    "model": self._string_schema("Model id used by the completion."),
                    "choices": {"type": "array", "items": {"$ref": "#/components/schemas/CreateCompletionChoice"}, "description": "Generated completion choices."},
                    "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
                    "system_fingerprint": self._string_schema("Backend fingerprint used to debug deterministic sampling changes."),
                },
            },
        }

    def _openai_moderation_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiModerationCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to classify text or multimodal input for moderation.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["model", "input"],
                "properties": {
                    "model": self._string_schema("Moderation model id or Cloud Router catalog key."),
                    "input": self._text_or_array_schema("Text or multimodal input to classify."),
                },
            },
            "OpenAiModeration": {
                "type": "object",
                "description": "OpenAI-compatible moderation response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "model", "results"],
                "properties": {
                    "id": self._string_schema("Moderation response identifier."),
                    "model": self._string_schema("Moderation model used by the upstream."),
                    "results": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiModerationResult"}, "description": "Moderation classification results."},
                },
            },
            "OpenAiModerationResult": {
                "type": "object",
                "description": "Single OpenAI-compatible moderation classification result.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "flagged": self._boolean_schema("Whether the input was flagged by moderation."),
                    "categories": self._metadata_schema("Boolean category flags returned by the moderation model."),
                    "category_scores": self._number_map_schema("Moderation category scores keyed by category name."),
                },
            },
        }

    def _deepseek_web_tool_resource_schemas(self) -> dict[str, Any]:
        """DeepSeek's standalone web tools (`/v1/tools/search`, `/v1/tools/fetch`).

        The wire shapes mirror DeepSeek's published Search/Fetch references
        verbatim: `count` is result shaping only (billing is per successful
        request, never per result), `content` is empty unless `need_content` is
        true, and every optional metadata field on a result is nullable rather
        than omitted.
        """
        return {
            "OpenAiDeepSeekWebSearchRequest": {
                "type": "object",
                "description": "DeepSeek-compatible web search request.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["query"],
                "properties": {
                    "query": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 128,
                        "description": (
                            "Search query of 1 to 128 Unicode characters, not all whitespace. "
                            "Supports the site:, -site:, -term, -\"exact phrase\", \"exact "
                            "phrase\", lang:, after: and before: operators, which are forwarded "
                            "unchanged."
                        ),
                    },
                    "count": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 50,
                        "default": 10,
                        "description": "Number of results to return; does not change the per-request price.",
                    },
                    "ori_question": {
                        "type": "string",
                        "nullable": True,
                        "minLength": 1,
                        "maxLength": 128,
                        "description": (
                            "The user's original question that triggered the search, used to "
                            "improve query understanding. A null value is treated as absent."
                        ),
                    },
                    "localization": {
                        "type": "string",
                        "default": "",
                        "description": "Optional IP address used to prefer localized search results.",
                    },
                    "need_content": {
                        "type": "boolean",
                        "default": False,
                        "description": (
                            "Whether to return full page content in each result's content field. "
                            "When false, content is always an empty string."
                        ),
                    },
                },
            },
            "OpenAiDeepSeekWebSearchResult": {
                "type": "object",
                "description": "One ranked DeepSeek web search result.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": [
                    "rerank_score",
                    "title",
                    "url",
                    "snippet",
                    "summary",
                    "content",
                    "site_name",
                    "site_icon",
                    "date",
                    "authority",
                ],
                "properties": {
                    "rerank_score": {
                        "type": "number",
                        "minimum": 0,
                        "maximum": 3,
                        "description": (
                            "Relevance score from 0 to 3 combining relevance, authority and "
                            "freshness; 1.5 or above is considered high quality."
                        ),
                    },
                    "title": {"type": "string", "description": "Result title."},
                    "url": {"type": "string", "description": "Result URL."},
                    "snippet": {
                        "type": "string",
                        "description": "Short query-relevant excerpt intended for display.",
                    },
                    "summary": {
                        "type": "string",
                        "description": "Longer query-relevant summary intended for model consumption.",
                    },
                    "content": {
                        "type": "string",
                        "description": "Full page content when need_content is true, otherwise empty.",
                    },
                    "site_name": {
                        "type": "string",
                        "nullable": True,
                        "description": "Site name, or null when unavailable.",
                    },
                    "site_icon": {
                        "type": "string",
                        "nullable": True,
                        "description": "Site icon URL, or null when unavailable.",
                    },
                    "date": {
                        "type": "string",
                        "format": "date-time",
                        "nullable": True,
                        "description": "Publication time in UTC RFC 3339 format, or null when unknown.",
                    },
                    "authority": {
                        "type": "integer",
                        "minimum": -1,
                        "maximum": 4,
                        "description": "Page authority from 0 to 4, where -1 means unknown.",
                    },
                },
            },
            "OpenAiDeepSeekWebSearchResponse": {
                "type": "object",
                "description": "DeepSeek-compatible web search response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["results"],
                "properties": {
                    "results": {
                        "type": "array",
                        "items": {"$ref": "#/components/schemas/OpenAiDeepSeekWebSearchResult"},
                        "description": (
                            "Ranked search results; empty when the search matched nothing. "
                            "An empty array is a successful but unbilled request."
                        ),
                    }
                },
            },
            "OpenAiDeepSeekWebFetchRequest": {
                "type": "object",
                "description": "DeepSeek-compatible request to fetch a single web page as Markdown.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["url"],
                "properties": {
                    "url": {
                        "type": "string",
                        "format": "uri",
                        "minLength": 1,
                        "maxLength": 8192,
                        "description": (
                            "Absolute HTTP or HTTPS URL to fetch. Must contain a host, must not "
                            "carry a username or password, and is limited to 8192 characters."
                        ),
                    }
                },
            },
            "OpenAiDeepSeekWebFetchResponse": {
                "type": "object",
                "description": "DeepSeek-compatible fetched page: title plus Markdown body.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["title", "content"],
                "properties": {
                    "title": {
                        "type": "string",
                        "description": "Page title; an empty string when the page declares none.",
                    },
                    "content": {
                        "type": "string",
                        "description": (
                            "Extracted page body rendered as Markdown. A response whose body "
                            "could not be extracted is never billed, which is why an empty "
                            "body is a free call rather than a chargeable one."
                        ),
                    },
                },
            },
        }

    def _openai_response_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiResponseInputTokenCountRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to count tokens for a Responses API input (`POST /v1/responses/input_tokens`). Supply `input` or `previous_response_id`.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "model": self._string_schema("Model id or Cloud Router catalog key used for token counting."),
                    "input": {
                        "oneOf": [
                            {"type": "string"},
                            {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiResponseInputItem"}},
                        ],
                        "description": "Responses API input to count.",
                    },
                    "previous_response_id": self._string_schema("Count the input of a stored previous response instead of a fresh input."),
                    "tools": self._json_array_schema("Tools included in the count when supported."),
                    "text": self._json_value_schema("Text output configuration."),
                    "reasoning": self._json_value_schema("Reasoning configuration."),
                    "truncation": self._string_schema("Truncation strategy.", enum=["auto", "disabled"]),
                    "instructions": self._string_schema("Optional system or developer instructions included in the count."),
                    "personality": self._json_value_schema("Personality or style configuration."),
                    "conversation": self._json_value_schema("Conversation reference or inline conversation."),
                    "tool_choice": self._json_value_schema("Tool choice configuration."),
                    "parallel_tool_calls": self._boolean_schema("Whether the model may call tools in parallel."),
                },
            },
            "OpenAiResponseInputTokenCount": {
                "type": "object",
                "description": "OpenAI-compatible response input token count result.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["input_tokens"],
                "properties": {
                    "object": self._string_schema("Object type returned by the token count endpoint."),
                    "input_tokens": self._integer_schema("Number of input tokens counted."),
                    "input_tokens_details": {"$ref": "#/components/schemas/OpenAiResponseInputTokensDetails"},
                    "model": self._string_schema("Model used for token counting."),
                },
            },
            "OpenAiResponseCompactRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to compact response or conversation state (`POST /v1/responses/compact`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["model"],
                "properties": {
                    "model": self._string_schema("Model id or Cloud Router catalog key used for compaction."),
                    "input": self._json_value_schema("Responses API input, response state, or conversation state to compact."),
                    "previous_response_id": self._string_schema("Previous response identifier to compact from."),
                    "instructions": self._string_schema("System or developer instructions applied before compaction."),
                    "image": {"type": "object", "additionalProperties": True, "description": "Image context compression options, for example `{context_compression: auto}`."},
                    "prompt_cache_key": {"type": "string", "maxLength": 64, "description": "Prompt cache key."},
                    "prompt_cache_retention": {"type": "string", "enum": ["in_memory", "24h"], "description": "How long to retain the prompt cache entry."},
                    "prompt_cache_options": {"type": "object", "additionalProperties": True, "description": "Prompt cache options."},
                    "service_tier": {"type": "string", "enum": ["auto", "default", "fast", "flex", "priority"], "description": "Processing service tier."},
                },
            },
            "OpenAiResponseInputItemList": self._openai_list_schema("response input items", "OpenAiResponseInputItem"),
        }

    def _openai_chat_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiChatCompletionList": self._openai_list_schema("chat completions", "OpenAiChatCompletion"),
            "OpenAiChatCompletionUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update stored chat completion metadata.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "metadata": self._metadata_schema("Replacement developer-defined metadata for the stored chat completion."),
                },
            },
            "OpenAiChatCompletionMessageList": self._openai_list_schema("chat completion messages", "OpenAiChatMessage"),
        }

    def _openai_image_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiImageList": {
                "type": "object",
                "description": "OpenAI-compatible image generation response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["created", "data"],
                "properties": {
                    "created": self._integer_schema("Unix timestamp in seconds when the image output was created.", format_="int64"),
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiImage"}, "description": "Generated, edited, or varied image outputs."},
                    "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
                },
            },
            "OpenAiImage": {
                "type": "object",
                "description": "OpenAI-compatible image output object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "url": self._string_schema("Image URL when the upstream returns hosted output.", format_="uri"),
                    "b64_json": self._string_schema("Base64-encoded image bytes when requested."),
                    "revised_prompt": self._string_schema("Prompt revised by the upstream image model."),
                    "mime_type": self._string_schema("Image MIME type when returned."),
                },
            },
        }

    def _openai_video_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiVideoList": self._openai_list_schema("videos", "OpenAiVideo"),
            "OpenAiVideo": {
                "type": "object",
                "description": "OpenAI-compatible video object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "status"],
                "properties": {
                    "id": self._string_schema("Video identifier."),
                    "object": self._string_schema("Object type, normally video.", enum=["video"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the video was created.", format_="int64"),
                    "completed_at": self._integer_schema("Unix timestamp in seconds when the video completed.", format_="int64"),
                    "model": self._string_schema("Video model used by the upstream."),
                    "status": self._string_schema("Video lifecycle status."),
                    "prompt": self._string_schema("Prompt used for the video request."),
                    "seconds": self._integer_schema("Generated or requested duration in seconds."),
                    "size": self._string_schema("Generated or requested video size."),
                    "url": self._string_schema("Generated video URL when returned by the upstream.", format_="uri"),
                    "content_url": self._string_schema("URL for video bytes when returned separately.", format_="uri"),
                    "metadata": self._metadata_schema("Developer-defined or provider-returned video metadata."),
                },
            },
            "OpenAiVideoCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a video (`POST /v1/videos`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["prompt"],
                "properties": {
                    "model": self._string_schema("Video model id such as sora-2 or sora-2-pro.", enum=["sora-2", "sora-2-pro", "sora-2-2025-10-06", "sora-2-pro-2025-10-06", "sora-2-2025-12-08"]),
                    "prompt": {"type": "string", "minLength": 1, "maxLength": 32000, "description": "Text prompt describing the video to generate."},
                    "input_reference": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "Optional input image reference.",
                        "properties": {
                            "image_url": {"type": "string", "format": "uri", "maxLength": 20971520, "description": "Fully qualified URL or base64 data URL."},
                            "file_id": {"type": "string", "description": "File API id of an uploaded image."},
                        },
                    },
                    "seconds": {"type": "string", "enum": ["4", "8", "12"], "description": "Requested video duration."},
                    "size": {"type": "string", "enum": ["720x1280", "1280x720", "1024x1792", "1792x1024"], "description": "Requested video size."},
                },
            },
            "OpenAiVideoEditRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to edit a video (`POST /v1/videos/edits`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["video", "prompt"],
                "properties": {
                    "video": self._json_value_schema("Source video reference, URL, file id, or provider-specific video payload."),
                    "prompt": {"type": "string", "description": "Text prompt describing the edit."},
                },
            },
            "OpenAiVideoExtendRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to extend a video (`POST /v1/videos/extensions`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["video", "prompt", "seconds"],
                "properties": {
                    "video": self._json_value_schema("Source video reference, URL, file id, or provider-specific video payload."),
                    "prompt": {"type": "string", "description": "Text prompt describing the extension."},
                    "seconds": {"type": "string", "description": "Extension duration in seconds."},
                },
            },
            "OpenAiVideoRemixRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to remix a video (`POST /v1/videos/{video_id}/remix`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["prompt"],
                "properties": {
                    "prompt": {"type": "string", "description": "Text prompt describing the remix."},
                },
            },
            "OpenAiVideoCharacter": {
                "type": "object",
                "description": "OpenAI-compatible reusable video character object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object"],
                "properties": {
                    "id": self._string_schema("Video character identifier."),
                    "object": self._string_schema("Object type, normally video.character.", enum=["video.character"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the character was created.", format_="int64"),
                    "name": self._string_schema("Human-readable character name."),
                    "description": self._string_schema("Human-readable character description."),
                    "image_url": self._string_schema("Reference image URL when returned.", format_="uri"),
                    "metadata": self._metadata_schema("Developer-defined character metadata."),
                },
            },
            "OpenAiVideoCharacterCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a reusable video character.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "name": self._string_schema("Human-readable character name."),
                    "description": self._string_schema("Human-readable character description."),
                    "image": self._json_value_schema("Reference image URL, file id, or provider-specific image payload."),
                    "metadata": self._metadata_schema("Developer-defined character metadata."),
                },
            },
            "OpenAiVideoCharacterMultipartRequest": {
                "type": "object",
                "description": "OpenAI-compatible multipart request to create a reusable video character.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "file": {"type": "string", "format": "binary", "description": "Binary character reference image."},
                    "image": {"type": "string", "format": "binary", "description": "Character reference image when required by the selected upstream."},
                    "name": self._string_schema("Human-readable character name."),
                    "description": self._string_schema("Human-readable character description."),
                    "metadata": self._json_string_schema("JSON-serialized character metadata."),
                },
            },
        }

    def _openai_audio_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiSpeechCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to synthesize speech audio.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["model", "input", "voice"],
                "properties": {
                    "model": self._string_schema("TTS model id such as tts-1, tts-1-hd, or gpt-4o-mini-tts."),
                    "input": {"type": "string", "maxLength": 4096, "description": "Text to synthesize; at most 4096 characters."},
                    "instructions": {"type": "string", "maxLength": 4096, "description": "Voice control instructions; not supported by tts-1 or tts-1-hd."},
                    "voice": self._string_schema("Built-in voice name such as alloy, ash, or marin, or a custom voice object with an `id`."),
                    "response_format": self._string_schema("Requested audio response format.", enum=["mp3", "opus", "aac", "flac", "wav", "pcm"]),
                    "speed": {"type": "number", "minimum": 0.25, "maximum": 4, "default": 1, "description": "Speech speed in [0.25, 4.0]."},
                    "stream_format": self._string_schema("Streaming format; `sse` is not supported by tts-1 or tts-1-hd.", enum=["sse", "audio"]),
                },
            },
            "OpenAiVoiceList": self._openai_list_schema("voices", "OpenAiVoice"),
            "OpenAiVoice": {
                "type": "object",
                "description": "OpenAI-compatible voice object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object"],
                "properties": {
                    "id": self._string_schema("Voice identifier."),
                    "object": self._string_schema("Object type, normally voice.", enum=["voice"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the voice was created.", format_="int64"),
                    "name": self._string_schema("Human-readable voice name."),
                    "description": self._string_schema("Human-readable voice description."),
                    "status": self._string_schema("Voice lifecycle status."),
                    "metadata": self._metadata_schema("Developer-defined voice metadata."),
                },
            },
            "OpenAiVoiceCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a voice from a prompt.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["type", "name", "prompt"],
                "properties": {
                    "type": {"type": "string", "enum": ["prompt"], "description": "Creation mode; only `prompt` is supported."},
                    "name": self._string_schema("Human-readable voice name."),
                    "prompt": {"type": "string", "minLength": 1, "maxLength": 2000, "description": "Description of the desired voice."},
                    "script_hint": {"type": "string", "minLength": 1, "maxLength": 2000, "description": "Optional text the voice speaks during creation."},
                    "model": self._string_schema("Voice model id."),
                },
            },
            "OpenAiVoiceCreateMultipartRequest": {
                "type": "object",
                "description": "OpenAI-compatible multipart request to create a voice.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "file": {"type": "string", "format": "binary", "description": "Binary voice sample or voice package."},
                    "type": {"type": "string", "enum": ["prompt"], "description": "Creation mode; only `prompt` is supported."},
                    "name": self._string_schema("Human-readable voice name."),
                    "prompt": {"type": "string", "description": "Description of the desired voice."},
                    "script_hint": {"type": "string", "description": "Optional text the voice speaks during creation."},
                    "model": self._string_schema("Voice model id."),
                },
            },
            "OpenAiVoiceConsentList": self._openai_list_schema("voice consents", "OpenAiVoiceConsent"),
            "OpenAiVoiceConsent": {
                "type": "object",
                "description": "OpenAI-compatible voice consent object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object"],
                "properties": {
                    "id": self._string_schema("Voice consent identifier."),
                    "object": self._string_schema("Object type, normally voice.consent.", enum=["voice.consent"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the consent was created.", format_="int64"),
                    "name": self._string_schema("Human-readable consent name."),
                    "status": self._string_schema("Consent lifecycle status."),
                    "consent_document": self._json_value_schema("Consent document or provider-specific consent payload."),
                    "metadata": self._metadata_schema("Developer-defined consent metadata."),
                },
            },
            "OpenAiVoiceConsentUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update a voice consent.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "name": self._string_schema("Human-readable consent name."),
                },
            },
            "OpenAiVoiceConsentCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a voice consent.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "name": self._string_schema("Human-readable consent name."),
                    "consent_document": self._json_value_schema("Consent document or provider-specific consent payload."),
                    "metadata": self._metadata_schema("Developer-defined consent metadata."),
                },
            },
            "OpenAiAudioTranscription": {
                "type": "object",
                "description": "OpenAI-compatible audio transcription response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["text"],
                "properties": {
                    "text": self._string_schema("Transcribed text."),
                    "language": self._string_schema("Detected or requested language."),
                    "duration": self._number_schema("Audio duration in seconds when returned."),
                    "segments": self._json_array_schema("Timestamped transcription segments when returned."),
                    "words": self._json_array_schema("Timestamped word records when returned."),
                },
            },
            "OpenAiAudioTranslation": {
                "type": "object",
                "description": "OpenAI-compatible audio translation response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["text"],
                "properties": {
                    "text": self._string_schema("Translated text."),
                    "duration": self._number_schema("Audio duration in seconds when returned."),
                    "segments": self._json_array_schema("Timestamped translation segments when returned."),
                },
            },
        }

    def _openai_file_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiFileList": self._openai_list_schema("files", "OpenAiFile"),
            "OpenAiFile": {
                "type": "object",
                "description": "OpenAI-compatible file object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "bytes", "created_at", "filename", "purpose"],
                "properties": {
                    "id": self._string_schema("File identifier."),
                    "object": self._string_schema("Object type, normally file.", enum=["file"]),
                    "bytes": self._integer_schema("File size in bytes.", format_="int64"),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the file was created.", format_="int64"),
                    "filename": self._string_schema("Uploaded file name."),
                    "purpose": self._string_schema("OpenAI-compatible file purpose."),
                    "status": self._string_schema("File processing status when returned by the upstream."),
                    "status_details": self._json_value_schema("Provider status details when returned."),
                },
            },
        }

    def _openai_container_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiContainerList": self._openai_list_schema("containers", "OpenAiContainer"),
            "OpenAiContainer": {
                "type": "object",
                "description": "OpenAI-compatible container object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "status"],
                "properties": {
                    "id": self._string_schema("Container identifier."),
                    "object": self._string_schema("Object type, normally container.", enum=["container"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the container was created.", format_="int64"),
                    "name": self._string_schema("Human-readable container name."),
                    "status": self._string_schema("Container lifecycle status."),
                    "memory_limit": self._string_schema("Memory limit or container size selected for tool execution."),
                    "expires_at": self._integer_schema("Unix timestamp in seconds when the container expires.", format_="int64"),
                    "last_active_at": self._integer_schema("Unix timestamp in seconds when the container was last active.", format_="int64"),
                    "metadata": self._metadata_schema("Developer-defined container metadata."),
                },
            },
            "OpenAiContainerCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a container.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "name": self._string_schema("Human-readable container name."),
                    "file_ids": self._string_array_schema("File identifiers to attach to the container on creation."),
                    "memory_limit": self._string_schema("Requested memory limit or container size."),
                    "expires_after": {"type": "object", "additionalProperties": True, "description": "Container expiration policy."},
                    "skills": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Skills to load in the container."},
                    "network_policy": {"type": "object", "additionalProperties": True, "description": "Container network policy."},
                },
            },
            "OpenAiContainerFileList": self._openai_list_schema("container files", "OpenAiContainerFile"),
            "OpenAiContainerFile": {
                "type": "object",
                "description": "OpenAI-compatible container file object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at"],
                "properties": {
                    "id": self._string_schema("Container file identifier."),
                    "object": self._string_schema("Object type, normally container.file.", enum=["container.file"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the file was created.", format_="int64"),
                    "container_id": self._string_schema("Container identifier that owns the file."),
                    "filename": self._string_schema("Container file name."),
                    "path": self._string_schema("Path of the file inside the container."),
                    "bytes": self._integer_schema("File size in bytes.", format_="int64"),
                    "purpose": self._string_schema("Container file purpose when returned."),
                    "metadata": self._metadata_schema("Developer-defined container file metadata."),
                },
            },
            "OpenAiContainerFileCreateMultipartRequest": {
                "type": "object",
                "description": "OpenAI-compatible multipart request to upload or create a container file.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["file"],
                "properties": {
                    "file": {"type": "string", "format": "binary", "description": "Binary file payload for the container."},
                    "purpose": self._string_schema("Container file purpose when required by the selected upstream."),
                    "metadata": self._json_string_schema("JSON-serialized container file metadata."),
                },
            },
        }



    def _openai_vector_store_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiVectorStoreList": self._openai_list_schema("vector stores", "OpenAiVectorStore"),
            "OpenAiVectorStore": {
                "type": "object",
                "description": "OpenAI-compatible vector store object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "status"],
                "properties": {
                    "id": self._string_schema("Vector store identifier."),
                    "object": self._string_schema("Object type, normally vector_store.", enum=["vector_store"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the vector store was created.", format_="int64"),
                    "name": self._string_schema("Human-readable vector store name."),
                    "bytes": self._integer_schema("Storage used by the vector store in bytes.", format_="int64"),
                    "usage_bytes": self._integer_schema("Storage used by the vector store in bytes.", format_="int64"),
                    "file_counts": {"$ref": "#/components/schemas/OpenAiVectorStoreFileCounts"},
                    "status": self._string_schema("Vector store processing status."),
                    "expires_after": self._json_value_schema("Vector store expiration policy."),
                    "expires_at": self._integer_schema("Unix timestamp in seconds when the vector store expires.", format_="int64"),
                    "last_active_at": self._integer_schema("Unix timestamp in seconds when the vector store was last active.", format_="int64"),
                    "metadata": self._metadata_schema("Developer-defined vector store metadata."),
                },
            },
            "OpenAiVectorStoreFileCounts": {
                "type": "object",
                "description": "Counts of files in each vector store processing state.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "in_progress": self._integer_schema("Number of files currently being processed."),
                    "completed": self._integer_schema("Number of processed files."),
                    "failed": self._integer_schema("Number of failed files."),
                    "cancelled": self._integer_schema("Number of cancelled files."),
                    "total": self._integer_schema("Total number of files."),
                },
            },
            "OpenAiVectorStoreFileList": self._openai_list_schema("vector store files", "OpenAiVectorStoreFile"),
            "OpenAiVectorStoreFile": {
                "type": "object",
                "description": "OpenAI-compatible vector store file object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "vector_store_id", "status"],
                "properties": {
                    "id": self._string_schema("Vector store file identifier."),
                    "object": self._string_schema("Object type, normally vector_store.file.", enum=["vector_store.file"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the vector store file was created.", format_="int64"),
                    "usage_bytes": self._integer_schema("Storage used by the vector store file in bytes.", format_="int64"),
                    "vector_store_id": self._string_schema("Vector store identifier that owns this file."),
                    "status": self._string_schema("Vector store file processing status."),
                    "last_error": self._json_value_schema("Last processing error returned by the upstream."),
                    "chunking_strategy": self._json_value_schema("Chunking strategy applied to this file."),
                    "attributes": self._metadata_schema("File attributes used for vector store filtering."),
                },
            },
            "OpenAiVectorStoreFileCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to attach a file to a vector store.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["file_id"],
                "properties": {
                    "file_id": self._string_schema("File identifier to attach to the vector store."),
                    "chunking_strategy": self._json_value_schema("Chunking strategy used to process the file."),
                    "attributes": self._metadata_schema("File attributes used for vector store filtering."),
                },
            },
            "OpenAiVectorStoreCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a vector store.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "name": self._string_schema("Human-readable vector store name."),
                    "description": self._string_schema("Human-readable vector store description."),
                    "file_ids": self._string_array_schema("File identifiers to attach to the vector store."),
                    "expires_after": self._json_value_schema("Vector store expiration policy."),
                    "chunking_strategy": self._json_value_schema("Chunking strategy used to process attached files."),
                    "metadata": self._metadata_schema("Developer-defined vector store metadata."),
                },
            },
            "OpenAiVectorStoreUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update a vector store.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "name": self._string_schema("Human-readable vector store name."),
                    "expires_after": self._json_value_schema("Vector store expiration policy."),
                    "metadata": self._metadata_schema("Developer-defined vector store metadata."),
                },
            },
            "OpenAiVectorStoreSearchRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to search a vector store.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["query"],
                "properties": {
                    "query": self._text_or_array_schema("Search query text or structured query payload."),
                    "filters": self._json_value_schema("Structured metadata filters for the vector store search."),
                    "max_num_results": self._integer_schema("Maximum number of search results to return."),
                    "ranking_options": self._json_value_schema("Ranking options forwarded to compatible upstreams."),
                    "rewrite_query": self._boolean_schema("Whether the upstream may rewrite the query."),
                },
            },
            "OpenAiVectorStoreFileUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update vector store file attributes.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "attributes": self._metadata_schema("File attributes used for vector store filtering."),
                },
            },
            "OpenAiVectorStoreFileBatch": {
                "type": "object",
                "description": "OpenAI-compatible vector store file batch object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "vector_store_id", "status"],
                "properties": {
                    "id": self._string_schema("Vector store file batch identifier."),
                    "object": self._string_schema("Object type, normally vector_store.file_batch.", enum=["vector_store.file_batch"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the batch was created.", format_="int64"),
                    "vector_store_id": self._string_schema("Vector store identifier that owns this batch."),
                    "status": self._string_schema("Vector store file batch processing status."),
                    "file_counts": {"$ref": "#/components/schemas/OpenAiVectorStoreFileCounts"},
                },
            },
            "OpenAiVectorStoreFileBatchCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to attach multiple files to a vector store.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "file_ids": self._string_array_schema("File identifiers to attach to the vector store."),
                    "files": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Inline file payloads to attach."},
                    "chunking_strategy": self._json_value_schema("Chunking strategy used to process the files."),
                    "attributes": self._metadata_schema("File attributes used for vector store filtering."),
                },
            },
            "OpenAiVectorStoreSearchResponse": {
                "type": "object",
                "description": "OpenAI-compatible vector store search response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "object": self._string_schema("Object type returned by the search endpoint."),
                    "search_query": self._string_array_schema("Queries used for the vector store search."),
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiVectorStoreSearchResult"}, "description": "Vector store search results."},
                },
            },
            "OpenAiVectorStoreSearchResult": {
                "type": "object",
                "description": "Single vector store search result.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "file_id": self._string_schema("Matched file identifier."),
                    "filename": self._string_schema("Matched filename."),
                    "score": self._number_schema("Search relevance score."),
                    "content": self._json_array_schema("Matched text content chunks."),
                    "attributes": self._metadata_schema("File attributes returned with the result."),
                },
            },
        }

    def _openai_batch_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiBatchList": self._openai_list_schema("batches", "OpenAiBatch"),
            "OpenAiBatch": {
                "type": "object",
                "description": "OpenAI-compatible batch object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "endpoint", "input_file_id", "completion_window", "status"],
                "properties": {
                    "id": self._string_schema("Batch identifier."),
                    "object": self._string_schema("Object type, normally batch.", enum=["batch"]),
                    "endpoint": self._string_schema("Endpoint processed by the batch."),
                    "errors": self._json_value_schema("Batch error list or envelope when returned."),
                    "input_file_id": self._string_schema("Input file identifier containing batch requests."),
                    "completion_window": self._string_schema("Time window in which the batch should be processed."),
                    "status": self._string_schema("Batch processing status."),
                    "output_file_id": self._string_schema("Output file identifier produced by the batch."),
                    "error_file_id": self._string_schema("Error file identifier produced by the batch."),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the batch was created.", format_="int64"),
                    "in_progress_at": self._integer_schema("Unix timestamp in seconds when the batch started.", format_="int64"),
                    "expires_at": self._integer_schema("Unix timestamp in seconds when the batch expires.", format_="int64"),
                    "finalizing_at": self._integer_schema("Unix timestamp in seconds when the batch started finalizing.", format_="int64"),
                    "completed_at": self._integer_schema("Unix timestamp in seconds when the batch completed.", format_="int64"),
                    "failed_at": self._integer_schema("Unix timestamp in seconds when the batch failed.", format_="int64"),
                    "expired_at": self._integer_schema("Unix timestamp in seconds when the batch expired.", format_="int64"),
                    "cancelling_at": self._integer_schema("Unix timestamp in seconds when cancellation started.", format_="int64"),
                    "cancelled_at": self._integer_schema("Unix timestamp in seconds when the batch was cancelled.", format_="int64"),
                    "request_counts": {"$ref": "#/components/schemas/OpenAiBatchRequestCounts"},
                    "metadata": self._metadata_schema("Developer-defined batch metadata."),
                },
            },
            "OpenAiBatchRequestCounts": {
                "type": "object",
                "description": "Batch request processing counters.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "total": self._integer_schema("Total number of requests in the batch."),
                    "completed": self._integer_schema("Number of completed requests."),
                    "failed": self._integer_schema("Number of failed requests."),
                },
            },
            "OpenAiBatchCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a batch.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["input_file_id", "endpoint", "completion_window"],
                "properties": {
                    "input_file_id": self._string_schema("Uploaded file identifier containing batch requests."),
                    "endpoint": self._string_schema("OpenAI-compatible endpoint to process."),
                    "completion_window": self._string_schema("Time window in which the batch should be processed."),
                    "output_expires_after": {"type": "object", "additionalProperties": True, "description": "Expiration policy for batch output files, for example `{anchor: created_at, seconds: 259200}`."},
                    "metadata": self._metadata_schema("Developer-defined batch metadata."),
                },
            },
        }

    def _openai_assistant_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiAssistantList": self._openai_list_schema("assistants", "OpenAiAssistant"),
            "OpenAiAssistant": {
                "type": "object",
                "description": "OpenAI-compatible assistant object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "model"],
                "properties": {
                    "id": self._string_schema("Assistant identifier."),
                    "object": self._string_schema("Object type, normally assistant.", enum=["assistant"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the assistant was created.", format_="int64"),
                    "name": self._string_schema("Assistant name."),
                    "description": self._string_schema("Assistant description."),
                    "model": self._string_schema("Model id used by the assistant."),
                    "instructions": self._string_schema("Instructions applied by the assistant."),
                    "tools": self._json_array_schema("Tool definitions available to the assistant."),
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined assistant metadata."),
                    "temperature": self._number_schema("Sampling temperature."),
                    "top_p": self._number_schema("Nucleus sampling probability mass."),
                    "response_format": self._json_value_schema("Assistant response format configuration."),
                },
            },
            "OpenAiAssistantCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create an assistant.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["model"],
                "properties": {
                    "model": self._string_schema("Model id used by the assistant."),
                    "name": self._string_schema("Assistant name."),
                    "description": self._string_schema("Assistant description."),
                    "instructions": self._string_schema("Instructions applied by the assistant."),
                    "reasoning_effort": {"type": "string", "enum": ["none", "minimal", "low", "medium", "high", "xhigh", "max"], "default": "medium", "description": "Reasoning effort for reasoning models."},
                    "tools": self._json_array_schema("Tool definitions available to the assistant."),
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined assistant metadata."),
                    "temperature": self._number_schema("Sampling temperature."),
                    "top_p": self._number_schema("Nucleus sampling probability mass."),
                    "response_format": self._json_value_schema("Assistant response format configuration."),
                },
            },
            "OpenAiAssistantUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update an assistant.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "model": self._string_schema("Replacement model id used by the assistant."),
                    "name": self._string_schema("Assistant name."),
                    "description": self._string_schema("Assistant description."),
                    "instructions": self._string_schema("Instructions applied by the assistant."),
                    "reasoning_effort": {"type": "string", "enum": ["none", "minimal", "low", "medium", "high", "xhigh", "max"], "default": "medium", "description": "Reasoning effort for reasoning models."},
                    "tools": self._json_array_schema("Tool definitions available to the assistant."),
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined assistant metadata."),
                    "temperature": self._number_schema("Sampling temperature."),
                    "top_p": self._number_schema("Nucleus sampling probability mass."),
                    "response_format": self._json_value_schema("Assistant response format configuration."),
                },
            },
            "OpenAiThread": {
                "type": "object",
                "description": "OpenAI-compatible thread object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at"],
                "properties": {
                    "id": self._string_schema("Thread identifier."),
                    "object": self._string_schema("Object type, normally thread.", enum=["thread"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the thread was created.", format_="int64"),
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined thread metadata."),
                },
            },
            "OpenAiThreadCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a thread.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "messages": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiThreadMessageCreateRequest"}, "description": "Initial messages to add to the thread."},
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined thread metadata."),
                },
            },
            "OpenAiThreadUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update a thread.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined thread metadata."),
                },
            },
            "OpenAiThreadMessageList": self._openai_list_schema("thread messages", "OpenAiThreadMessage"),
            "OpenAiThreadMessage": {
                "type": "object",
                "description": "OpenAI-compatible thread message object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "thread_id", "role", "content"],
                "properties": {
                    "id": self._string_schema("Message identifier."),
                    "object": self._string_schema("Object type, normally thread.message.", enum=["thread.message"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the message was created.", format_="int64"),
                    "thread_id": self._string_schema("Thread identifier that owns the message."),
                    "status": self._string_schema("Message processing status."),
                    "incomplete_details": self._json_value_schema("Details explaining why a message is incomplete."),
                    "completed_at": self._integer_schema("Unix timestamp in seconds when the message completed.", format_="int64"),
                    "incomplete_at": self._integer_schema("Unix timestamp in seconds when the message became incomplete.", format_="int64"),
                    "role": self._string_schema("Message role."),
                    "content": self._json_array_schema("Message content parts."),
                    "assistant_id": self._string_schema("Assistant identifier associated with the message."),
                    "run_id": self._string_schema("Run identifier associated with the message."),
                    "attachments": self._json_array_schema("Message file or tool attachments."),
                    "metadata": self._metadata_schema("Developer-defined message metadata."),
                },
            },
            "OpenAiThreadMessageCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a thread message.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["role", "content"],
                "properties": {
                    "role": self._string_schema("Message role."),
                    "content": self._json_value_schema("Message content as text or structured content parts."),
                    "attachments": self._json_array_schema("Message file or tool attachments."),
                    "metadata": self._metadata_schema("Developer-defined message metadata."),
                },
            },
            "OpenAiThreadMessageUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update a thread message.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "metadata": self._metadata_schema("Developer-defined message metadata."),
                },
            },
            "OpenAiRunList": self._openai_list_schema("runs", "OpenAiRun"),
            "OpenAiRun": {
                "type": "object",
                "description": "OpenAI-compatible thread run object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "assistant_id", "thread_id", "status"],
                "properties": {
                    "id": self._string_schema("Run identifier."),
                    "object": self._string_schema("Object type, normally thread.run.", enum=["thread.run"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the run was created.", format_="int64"),
                    "assistant_id": self._string_schema("Assistant identifier used by the run."),
                    "thread_id": self._string_schema("Thread identifier used by the run."),
                    "status": self._string_schema("Run status."),
                    "required_action": self._json_value_schema("Action required to continue the run."),
                    "last_error": self._json_value_schema("Last run error returned by the upstream."),
                    "expires_at": self._integer_schema("Unix timestamp in seconds when the run expires.", format_="int64"),
                    "started_at": self._integer_schema("Unix timestamp in seconds when the run started.", format_="int64"),
                    "cancelled_at": self._integer_schema("Unix timestamp in seconds when the run was cancelled.", format_="int64"),
                    "failed_at": self._integer_schema("Unix timestamp in seconds when the run failed.", format_="int64"),
                    "completed_at": self._integer_schema("Unix timestamp in seconds when the run completed.", format_="int64"),
                    "model": self._string_schema("Model id used by the run."),
                    "instructions": self._string_schema("Instructions applied to the run."),
                    "tools": self._json_array_schema("Tool definitions available to the run."),
                    "metadata": self._metadata_schema("Developer-defined run metadata."),
                    "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
                },
            },
            "OpenAiRunCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a thread run.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["assistant_id"],
                "properties": {
                    "assistant_id": self._string_schema("Assistant identifier used by the run."),
                    "model": self._string_schema("Model override used by the run."),
                    "reasoning_effort": {"type": "string", "enum": ["none", "minimal", "low", "medium", "high", "xhigh", "max"], "default": "medium", "description": "Reasoning effort for reasoning models."},
                    "instructions": self._string_schema("Instructions applied to the run."),
                    "additional_instructions": self._string_schema("Additional instructions appended for this run."),
                    "additional_messages": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiThreadMessageCreateRequest"}, "description": "Messages appended to the thread before the run starts."},
                    "tools": self._json_array_schema("Tool definitions available to the run."),
                    "metadata": self._metadata_schema("Developer-defined run metadata."),
                    "temperature": self._number_schema("Sampling temperature."),
                    "top_p": self._number_schema("Nucleus sampling probability mass."),
                    "max_prompt_tokens": self._integer_schema("Maximum prompt tokens before truncation."),
                    "max_completion_tokens": self._integer_schema("Maximum completion tokens."),
                    "truncation_strategy": self._json_value_schema("Context truncation strategy."),
                    "tool_choice": self._json_value_schema("Tool choice configuration."),
                    "parallel_tool_calls": self._boolean_schema("Whether the model may call tools in parallel."),
                    "response_format": self._json_value_schema("Run response format configuration."),
                    "stream": self._boolean_schema("Whether to stream run events."),
                },
            },
            "OpenAiThreadAndRunCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a thread and start a run.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["assistant_id"],
                "properties": {
                    "assistant_id": self._string_schema("Assistant identifier used by the run."),
                    "thread": {"$ref": "#/components/schemas/OpenAiThreadCreateRequest"},
                    "model": self._string_schema("Model override used by the run."),
                    "instructions": self._string_schema("Instructions applied to the run."),
                    "tools": self._json_array_schema("Tool definitions available to the run."),
                    "tool_resources": self._json_value_schema("Resources available to assistant tools."),
                    "metadata": self._metadata_schema("Developer-defined run metadata."),
                    "temperature": self._number_schema("Sampling temperature."),
                    "top_p": self._number_schema("Nucleus sampling probability mass."),
                    "max_prompt_tokens": self._integer_schema("Maximum prompt tokens before truncation."),
                    "max_completion_tokens": self._integer_schema("Maximum completion tokens."),
                    "truncation_strategy": self._json_value_schema("Context truncation strategy."),
                    "tool_choice": self._json_value_schema("Tool choice configuration."),
                    "parallel_tool_calls": self._boolean_schema("Whether the model may call tools in parallel."),
                    "response_format": self._json_value_schema("Run response format configuration."),
                    "stream": self._boolean_schema("Whether to stream run events."),
                },
            },
            "OpenAiRunUpdateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to update a thread run.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "metadata": self._metadata_schema("Developer-defined run metadata."),
                },
            },
            "OpenAiRunSubmitToolOutputsRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to submit tool outputs for a run.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["tool_outputs"],
                "properties": {
                    "tool_outputs": self._json_array_schema("Tool outputs submitted to continue the run."),
                    "stream": self._boolean_schema("Whether to stream run events after submitting tool outputs."),
                },
            },
            "OpenAiRunStepList": self._openai_list_schema("run steps", "OpenAiRunStep"),
            "OpenAiRunStep": {
                "type": "object",
                "description": "OpenAI-compatible run step object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "assistant_id", "thread_id", "run_id", "type", "status"],
                "properties": {
                    "id": self._string_schema("Run step identifier."),
                    "object": self._string_schema("Object type, normally thread.run.step.", enum=["thread.run.step"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the run step was created.", format_="int64"),
                    "assistant_id": self._string_schema("Assistant identifier associated with the run step."),
                    "thread_id": self._string_schema("Thread identifier associated with the run step."),
                    "run_id": self._string_schema("Run identifier associated with the run step."),
                    "type": self._string_schema("Run step type."),
                    "status": self._string_schema("Run step status."),
                    "step_details": self._json_value_schema("Run step detail payload."),
                    "last_error": self._json_value_schema("Last run step error returned by the upstream."),
                    "expired_at": self._integer_schema("Unix timestamp in seconds when the run step expired.", format_="int64"),
                    "cancelled_at": self._integer_schema("Unix timestamp in seconds when the run step was cancelled.", format_="int64"),
                    "failed_at": self._integer_schema("Unix timestamp in seconds when the run step failed.", format_="int64"),
                    "completed_at": self._integer_schema("Unix timestamp in seconds when the run step completed.", format_="int64"),
                    "metadata": self._metadata_schema("Developer-defined run step metadata."),
                    "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
                },
            },
        }


    def _openai_upload_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiUpload": {
                "type": "object",
                "description": "OpenAI-compatible upload object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "bytes", "created_at", "filename", "purpose", "status"],
                "properties": {
                    "id": self._string_schema("Upload identifier."),
                    "object": self._string_schema("Object type, normally upload.", enum=["upload"]),
                    "bytes": self._integer_schema("Total number of bytes expected in the upload.", format_="int64"),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the upload was created.", format_="int64"),
                    "expires_at": self._integer_schema("Unix timestamp in seconds when the upload expires.", format_="int64"),
                    "filename": self._string_schema("Upload filename."),
                    "purpose": self._string_schema("OpenAI-compatible upload purpose."),
                    "status": self._string_schema("Upload status."),
                    "file": {"$ref": "#/components/schemas/OpenAiFile"},
                },
            },
            "OpenAiUploadCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create an upload.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["bytes", "filename", "mime_type", "purpose"],
                "properties": {
                    "bytes": self._integer_schema("Total number of bytes in the upload.", format_="int64"),
                    "filename": self._string_schema("Upload filename."),
                    "mime_type": self._string_schema("Upload MIME type."),
                    "purpose": self._string_schema("OpenAI-compatible upload purpose."),
                    "expires_after": {"type": "object", "additionalProperties": True, "description": "Upload expiration policy, for example `{anchor: created_at, seconds: 3600}`."},
                },
            },
            "OpenAiUploadPart": {
                "type": "object",
                "description": "OpenAI-compatible upload part object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "created_at", "upload_id"],
                "properties": {
                    "id": self._string_schema("Upload part identifier."),
                    "object": self._string_schema("Object type, normally upload.part.", enum=["upload.part"]),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the part was uploaded.", format_="int64"),
                    "upload_id": self._string_schema("Upload identifier associated with the part."),
                },
            },
            "OpenAiUploadCompleteRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to complete an upload.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["part_ids"],
                "properties": {
                    "part_ids": self._string_array_schema("Ordered upload part identifiers used to complete the upload."),
                    "md5": self._string_schema("Optional MD5 checksum for completed upload bytes."),
                },
            },
        }


    def _openai_realtime_resource_schemas(self) -> dict[str, Any]:
        return {
            "OpenAiRealtimeClientSecret": {
                "type": "object",
                "description": "OpenAI-compatible realtime client secret bootstrap response.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["client_secret"],
                "properties": {
                    "client_secret": {"$ref": "#/components/schemas/OpenAiRealtimeClientSecretValue"},
                    "session": self._json_value_schema("Realtime session object returned by the upstream."),
                },
            },
            "OpenAiRealtimeClientSecretValue": {
                "type": "object",
                "description": "Ephemeral realtime client secret value.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["value"],
                "properties": {
                    "value": self._string_schema("Ephemeral secret value."),
                    "expires_at": self._integer_schema("Unix timestamp in seconds when the secret expires.", format_="int64"),
                },
            },
            "OpenAiRealtimeClientSecretCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create an ephemeral realtime client secret (`POST /v1/realtime/client_secrets`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "expires_after": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "Secret expiration policy.",
                        "properties": {
                            "anchor": {"type": "string", "enum": ["created_at"], "description": "Anchor for the expiration window."},
                            "seconds": {"type": "integer", "minimum": 10, "maximum": 7200, "description": "Seconds until the secret expires."},
                        },
                    },
                    "session": {"type": "object", "additionalProperties": True, "description": "Realtime session configuration accepted by the official client-secrets endpoint."},
                },
            },
            "OpenAiRealtimeCall": {
                "type": "object",
                "description": "OpenAI-compatible realtime call object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object", "status"],
                "properties": {
                    "id": self._string_schema("Realtime call identifier."),
                    "object": self._string_schema("Object type, normally realtime.call.", enum=["realtime.call"]),
                    "status": self._string_schema("Realtime call lifecycle status."),
                    "created_at": self._integer_schema("Unix timestamp in seconds when the call was created.", format_="int64"),
                    "sdp": self._string_schema("WebRTC SDP payload when returned as JSON."),
                    "session": self._json_value_schema("Realtime session object associated with the call."),
                    "metadata": self._metadata_schema("Developer-defined realtime call metadata."),
                },
            },
            "OpenAiRealtimeCallCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create or start a realtime call.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "sdp": self._string_schema("WebRTC SDP offer."),
                    "session": self._json_value_schema("Realtime session configuration."),
                    "metadata": self._metadata_schema("Developer-defined realtime call metadata."),
                },
            },
            "OpenAiRealtimeCallActionRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to accept an inbound realtime call (`POST /v1/realtime/calls/{call_id}/accept`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["type"],
                "properties": {
                    "type": self._string_schema("Action type."),
                    "output_modalities": {"type": "array", "items": {"type": "string"}, "description": "Output modalities; defaults to `[\"audio\"]`."},
                    "model": self._string_schema("Realtime model id."),
                    "instructions": self._string_schema("Session instructions."),
                    "audio": {"type": "object", "additionalProperties": True, "description": "Input and output audio configuration."},
                    "include": {"type": "array", "items": {"type": "string"}, "description": "Additional event types to include."},
                    "tracing": {"type": "object", "additionalProperties": True, "description": "Tracing configuration."},
                    "tools": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Tools available to the session."},
                    "tool_choice": {"type": "string", "default": "auto", "description": "Tool choice mode."},
                    "parallel_tool_calls": self._boolean_schema("Whether the model may call tools in parallel."),
                    "reasoning": {"type": "object", "additionalProperties": True, "description": "Reasoning configuration."},
                    "max_output_tokens": self._integer_schema("Maximum output tokens."),
                    "truncation": {"type": "object", "additionalProperties": True, "description": "Conversation truncation policy."},
                    "prompt": {"type": "object", "additionalProperties": True, "description": "Prompt template configuration."},
                },
            },
            "OpenAiRealtimeCallRejectRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to reject an inbound realtime call.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "status_code": self._integer_schema("SIP status code used to reject the call."),
                },
            },
            "OpenAiRealtimeCallReferRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to refer or transfer a realtime call.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["target_uri"],
                "properties": {
                    "target_uri": self._string_schema("SIP URI to transfer the call to."),
                },
            },
            "OpenAiRealtimeSession": {
                "type": "object",
                "description": "OpenAI-compatible realtime session object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object"],
                "properties": {
                    "id": self._string_schema("Realtime session identifier."),
                    "object": self._string_schema("Object type, normally realtime.session.", enum=["realtime.session"]),
                    "model": self._string_schema("Realtime model id used by the session."),
                    "modalities": self._string_array_schema("Realtime modalities enabled for the session."),
                    "instructions": self._string_schema("Realtime session instructions."),
                    "voice": self._string_schema("Voice identifier for realtime audio output."),
                    "client_secret": {"$ref": "#/components/schemas/OpenAiRealtimeClientSecretValue"},
                },
            },
            "OpenAiRealtimeSessionCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a realtime session (`POST /v1/realtime/sessions`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["client_secret"],
                "properties": {
                    "client_secret": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "Ephemeral secret used by the session.",
                        "properties": {
                            "value": {"type": "string", "description": "Secret value."},
                            "expires_at": {"type": "integer", "description": "Unix timestamp in seconds when the secret expires."},
                        },
                    },
                    "modalities": {"type": "array", "items": {"type": "string"}, "description": "Session modalities, for example text and audio."},
                    "instructions": self._string_schema("Session instructions."),
                    "voice": self._string_schema("Voice id or custom voice object."),
                    "input_audio_format": self._string_schema("Input audio format."),
                    "output_audio_format": self._string_schema("Output audio format."),
                    "input_audio_transcription": {"type": "object", "additionalProperties": True, "description": "Input transcription configuration.", "properties": {"model": {"type": "string", "description": "Transcription model."}}},
                    "speed": {"type": "number", "minimum": 0.25, "maximum": 1.5, "default": 1, "description": "Voice speed in [0.25, 1.5]."},
                    "tracing": {"type": "object", "additionalProperties": True, "description": "Tracing configuration."},
                    "turn_detection": {"type": "object", "additionalProperties": True, "description": "Voice activity detection configuration."},
                    "tools": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Tools available to the session."},
                    "tool_choice": self._string_schema("Tool choice mode."),
                    "temperature": self._number_schema("Sampling temperature."),
                    "max_response_output_tokens": self._integer_schema("Maximum output tokens per response."),
                    "truncation": {"type": "object", "additionalProperties": True, "description": "Conversation truncation policy."},
                    "prompt": {"type": "object", "additionalProperties": True, "description": "Prompt template configuration."},
                },
            },
            "OpenAiRealtimeTranscriptionSession": {
                "type": "object",
                "description": "OpenAI-compatible realtime transcription session object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object"],
                "properties": {
                    "id": self._string_schema("Realtime transcription session identifier."),
                    "object": self._string_schema("Object type, normally realtime.transcription_session.", enum=["realtime.transcription_session"]),
                    "input_audio_format": self._string_schema("Input audio format for transcription."),
                    "input_audio_transcription": self._json_value_schema("Realtime transcription configuration."),
                    "client_secret": {"$ref": "#/components/schemas/OpenAiRealtimeClientSecretValue"},
                },
            },
            "OpenAiRealtimeTranscriptionSessionCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a realtime transcription session (`POST /v1/realtime/transcription_sessions`).",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "turn_detection": {"type": "object", "additionalProperties": True, "description": "Voice activity detection configuration.", "properties": {
                        "type": {"type": "string", "description": "Detection type."},
                        "threshold": {"type": "number", "description": "Detection threshold."},
                        "prefix_padding_ms": {"type": "integer", "description": "Audio kept before detected speech."},
                        "silence_duration_ms": {"type": "integer", "description": "Silence required to end a turn."},
                    }},
                    "input_audio_noise_reduction": {"type": "object", "additionalProperties": True, "description": "Input noise-reduction configuration.", "properties": {
                        "type": {"type": "string", "description": "Noise-reduction type."},
                    }},
                    "input_audio_format": {"type": "string", "enum": ["pcm16", "g711_ulaw", "g711_alaw"], "default": "pcm16", "description": "Input audio format."},
                    "input_audio_transcription": {"type": "object", "additionalProperties": True, "description": "Transcription configuration.", "properties": {
                        "model": {"type": "string", "description": "Transcription model."},
                        "language": {"type": "string", "description": "Expected language."},
                        "languages": {"type": "array", "items": {"type": "string"}, "description": "Candidate languages."},
                        "keywords": {"type": "array", "items": {"type": "string"}, "description": "Keywords to bias recognition."},
                        "prompt": {"type": "string", "description": "Transcription prompt."},
                        "delay": {"type": "string", "description": "Transcription delay mode."},
                    }},
                    "include": {"type": "array", "items": {"type": "string"}, "description": "Additional event types to include."},
                },
            },
            "OpenAiRealtimeTranslationSession": {
                "type": "object",
                "description": "OpenAI-compatible realtime translation session object.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "required": ["id", "object"],
                "properties": {
                    "id": self._string_schema("Realtime translation session identifier."),
                    "object": self._string_schema("Object type, normally realtime.translation_session.", enum=["realtime.translation_session"]),
                    "source_language": self._string_schema("Source language for realtime translation."),
                    "target_language": self._string_schema("Target language for realtime translation."),
                    "client_secret": {"$ref": "#/components/schemas/OpenAiRealtimeClientSecretValue"},
                },
            },
            "OpenAiRealtimeTranslationSessionCreateRequest": {
                "type": "object",
                "description": "OpenAI-compatible request to create a realtime translation session.",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "model": self._string_schema("Realtime translation model id or Cloud Router catalog key."),
                    "source_language": self._string_schema("Source language for realtime translation."),
                    "target_language": self._string_schema("Target language for realtime translation."),
                    "metadata": self._metadata_schema("Developer-defined realtime metadata."),
                },
            },
        }


    def _string_schema(self, description: str, *, enum: list[str] | None = None, format_: str | None = None) -> dict[str, Any]:
        schema: dict[str, Any] = {"type": "string", "description": description}
        if enum is not None:
            schema["enum"] = enum
        if format_ is not None:
            schema["format"] = format_
        return schema

    def _integer_schema(self, description: str, *, format_: str | None = None) -> dict[str, Any]:
        schema: dict[str, Any] = {"type": "integer", "description": description}
        if format_ is not None:
            schema["format"] = format_
        return schema

    def _number_schema(self, description: str) -> dict[str, Any]:
        return {"type": "number", "description": description}

    def _boolean_schema(self, description: str) -> dict[str, Any]:
        return {"type": "boolean", "description": description}

    def _string_array_schema(self, description: str) -> dict[str, Any]:
        return {"type": "array", "items": {"type": "string"}, "description": description}

    def _json_array_schema(self, description: str) -> dict[str, Any]:
        return {
            "type": "array",
            "items": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "description": description,
        }

    def _json_value_schema(self, description: str) -> dict[str, Any]:
        return {"allOf": [{"$ref": "#/components/schemas/ProviderJsonValue"}], "description": description}

    def _json_string_schema(self, description: str) -> dict[str, Any]:
        return {"type": "string", "description": description}

    def _metadata_schema(self, description: str) -> dict[str, Any]:
        return {
            "type": "object",
            "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
            "description": description,
        }

    def _text_or_array_schema(self, description: str) -> dict[str, Any]:
        return {
            "oneOf": [
                {"type": "string"},
                {"type": "array", "items": {"type": "string"}},
                {"type": "array", "items": {"$ref": "#/components/schemas/ProviderJsonValue"}},
            ],
            "description": description,
        }

    def _number_map_schema(self, description: str) -> dict[str, Any]:
        return {"type": "object", "additionalProperties": {"type": "number"}, "description": description}

    def _stop_schema(self) -> dict[str, Any]:
        return {
            "oneOf": [
                {"type": "string"},
                {"type": "array", "items": {"type": "string"}},
            ],
            "description": "Stop sequence or list of stop sequences.",
        }

    def render_json(self) -> str:
        return json.dumps(self.generate(), ensure_ascii=False, indent=2, sort_keys=True) + "\n"

    def write(self) -> Path:
        self.output_path.parent.mkdir(parents=True, exist_ok=True)
        self.output_path.write_text(self.render_json(), encoding="utf-8", newline="\n")
        return self.output_path

    def check(self) -> CloudRouterGatewayOpenApiCheckResult:
        if not self.output_path.exists():
            return CloudRouterGatewayOpenApiCheckResult(
                ok=False,
                messages=[f"Cloud Router gateway OpenAPI spec is missing: {self.output_path}"],
            )
        actual = self.output_path.read_text(encoding="utf-8")
        try:
            actual_spec = json.loads(actual)
        except json.JSONDecodeError as exc:
            return CloudRouterGatewayOpenApiCheckResult(
                ok=False,
                messages=[f"Cloud Router gateway OpenAPI spec is invalid JSON: {exc}"],
            )
        audit_messages = self._vendor_schema_quality_messages(actual_spec)
        if audit_messages:
            return CloudRouterGatewayOpenApiCheckResult(ok=False, messages=audit_messages)
        audit_messages = self._public_payload_schema_quality_messages(actual_spec)
        if audit_messages:
            return CloudRouterGatewayOpenApiCheckResult(ok=False, messages=audit_messages)
        audit_messages = self._openapi_reference_standard_messages(actual_spec)
        if audit_messages:
            return CloudRouterGatewayOpenApiCheckResult(ok=False, messages=audit_messages)

        expected = self.render_json()
        # The published contract also carries the standard `x-sdkwork-*`
        # extensions applied by `tools.sync-cloudrouter-api-standard-extensions.mjs`.
        # Those extensions are presentation metadata owned by that stamper, so
        # this check compares the authored contract modulo them instead of
        # forcing the stamper to never write.
        if _without_standard_extensions(actual_spec) != _without_standard_extensions(
            json.loads(expected)
        ):
            return CloudRouterGatewayOpenApiCheckResult(
                ok=False,
                messages=[f"Cloud Router gateway OpenAPI spec is stale: {self.output_path}"],
            )
        return CloudRouterGatewayOpenApiCheckResult(ok=True, messages=[])

    def _vendor_schema_quality_messages(self, spec: dict[str, Any]) -> list[str]:
        audit = audit_vendor_schema_quality(spec)
        messages: list[str] = []
        checks = [
            ("unregistered vendor paths", audit.unregistered_vendor_paths),
            ("unresolved refs", audit.unresolved_refs),
            ("non-component payload schemas", audit.non_component_payload_schemas),
            ("optional request bodies", audit.optional_request_bodies),
            ("path parameter mismatches", audit.path_parameter_mismatches),
            ("query parameter mismatches", audit.query_parameter_mismatches),
            ("open object components", audit.open_object_components),
            ("unregistered operation tags", audit.unregistered_operation_tags),
            ("generic payload refs", audit.generic_payload_refs),
            ("missing component descriptions", audit.missing_component_descriptions),
            ("inline free-form objects", audit.inline_free_form_objects),
            ("anonymous object union branches", audit.anonymous_object_union_branches),
        ]
        for label, items in checks:
            if not items:
                continue
            preview = "; ".join(items[:10])
            suffix = f"; ... {len(items) - 10} more" if len(items) > 10 else ""
            messages.append(f"Vendor schema quality audit failed: {label}: {preview}{suffix}")
        return messages

    def _public_payload_schema_quality_messages(self, spec: dict[str, Any]) -> list[str]:
        audit = audit_public_payload_schema_quality(spec)
        messages: list[str] = []
        checks = [
            ("generic payload refs", audit.generic_payload_refs),
            ("unresolved refs", audit.unresolved_refs),
            ("$ref sibling schemas", audit.ref_siblings),
            ("empty schema shapes", audit.empty_schema_shapes),
            ("untyped component properties", audit.untyped_component_properties),
            ("open object components", audit.open_object_components),
        ]
        for label, items in checks:
            if not items:
                continue
            preview = "; ".join(items[:10])
            suffix = f"; ... {len(items) - 10} more" if len(items) > 10 else ""
            messages.append(f"Public schema quality audit failed: {label}: {preview}{suffix}")
        return messages

    def _openapi_reference_standard_messages(self, spec: dict[str, Any]) -> list[str]:
        audit = audit_openapi_reference_standards(spec)
        messages: list[str] = []
        checks = [
            ("request body descriptions", audit.missing_request_body_descriptions),
            ("schema descriptions", audit.missing_schema_descriptions),
            ("union branch descriptions", audit.missing_union_branch_descriptions),
            ("additionalProperties descriptions", audit.missing_additional_properties_descriptions),
            ("OpenAPI 3.0 null type schemas", audit.null_type_schemas),
            ("OpenAPI 3.0 nullable schemas without type", audit.nullable_schemas_without_type),
            ("array schemas", audit.invalid_array_schemas),
            ("misplaced schema keywords", audit.misplaced_object_keywords),
            ("required properties", audit.missing_required_properties),
        ]
        for label, items in checks:
            if not items:
                continue
            preview = "; ".join(items[:10])
            suffix = f"; ... {len(items) - 10} more" if len(items) > 10 else ""
            messages.append(f"OpenAPI reference standard audit failed: {label}: {preview}{suffix}")
        return messages

    def _tags(self) -> list[dict[str, str]]:
        return [
            {"name": "Responses", "description": "OpenAI-compatible stateful multimodal response API."},
            {"name": "Conversations", "description": "OpenAI-compatible conversation state and item APIs."},
            {"name": "Chat", "description": "OpenAI-compatible chat completions API."},
            {"name": "Completions", "description": "OpenAI-compatible legacy text completions API."},
            {"name": "Embeddings", "description": "OpenAI-compatible text and multimodal embedding API."},
            {"name": "Models", "description": "List and inspect Cloud Router model catalog entries exposed through /v1."},
            {"name": "Images", "description": "OpenAI-compatible image generation, edit, and variation APIs."},
            {"name": "Videos", "description": "OpenAI-compatible video generation, remix, listing, and content APIs."},
            {"name": "Audio", "description": "OpenAI-compatible speech, transcription, and translation APIs."},
            {"name": "Files", "description": "OpenAI-compatible files and file content APIs."},
            {"name": "Vector Stores", "description": "OpenAI-compatible vector store and vector store file APIs."},
            {"name": "Assistants", "description": "OpenAI-compatible assistants, threads, messages, and runs APIs."},
            {"name": "Batches", "description": "OpenAI-compatible batch processing API."},
            {"name": "Containers", "description": "OpenAI-compatible container and container file APIs."},
            {"name": "Moderations", "description": "OpenAI-compatible moderation API."},
            {"name": "Tools", "description": "DeepSeek-compatible web search and page fetch tools exposed through Cloud Router routing."},
            {"name": "Uploads", "description": "OpenAI-compatible multipart upload APIs."},
            {"name": "Realtime", "description": "OpenAI-compatible realtime session bootstrap APIs."},
            {"name": "Images/vidu", "description": "Vidu image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/vidu", "description": "Vidu video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/kling", "description": "Kling-compatible video APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/kling", "description": "Kling-compatible image APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/suno", "description": "Suno-compatible music APIs exposed through Cloud Router vendor routing."},
            {"name": "Music/suno", "description": "Suno music generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Music/minimax", "description": "MiniMax music generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Music/mureka", "description": "Mureka song generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Music/elevenlabs", "description": "ElevenLabs music generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/minimax", "description": "MiniMax T2A speech synthesis APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/volcengine", "description": "Volcengine Ark speech APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/stability_ai", "description": "Stability AI Stable Audio text-to-audio APIs (music and sound effects) exposed through Cloud Router vendor routing."},
            {"name": "Audio/bytedance", "description": "ByteDance Seed TTS speech synthesis APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/alibaba", "description": "Alibaba DashScope Qwen-Audio-TTS and CosyVoice speech synthesis APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/kling", "description": "Kling text-to-audio and video-to-audio sound-effect APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/vidu", "description": "Vidu text2audio and timing2audio sound-effect APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/volcengine", "description": "Volcengine Ark image APIs exposed through Cloud Router vendor routing."},
            {"name": "Audio/elevenlabs", "description": "ElevenLabs-compatible audio APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/google", "description": "Google Gemini first-party image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/google", "description": "Google Gemini first-party Veo video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Chat/google", "description": "Google Gemini content generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Responses/google", "description": "Google Gemini cached content APIs exposed through Cloud Router vendor routing."},
            {"name": "Embeddings/google", "description": "Google Gemini embedding APIs exposed through Cloud Router vendor routing."},
            {"name": "Files/google", "description": "Google Gemini file APIs exposed through Cloud Router vendor routing."},
            {"name": "Files/anthropic", "description": "Anthropic file APIs exposed through Cloud Router vendor routing."},
            {"name": "Chat/anthropic", "description": "Anthropic message APIs exposed through Cloud Router vendor routing."},
            {"name": "Batches/anthropic", "description": "Anthropic message batch APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/volcengine", "description": "Volcengine Ark content generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Chat/typesafe", "description": "TypeSafe AI System One decision APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/alibaba", "description": "Alibaba DashScope Wanx image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/black_forest_labs", "description": "Black Forest Labs FLUX image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/black_forest_labs", "description": "Black Forest Labs FLUX video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/bytedance", "description": "ByteDance Ark Seedream image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/runway", "description": "Runway image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/minimax", "description": "MiniMax image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/stability_ai", "description": "Stability AI Stable Image APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/zhipu", "description": "Zhipu CogView image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Images/xai", "description": "xAI Grok Imagine image generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/xai", "description": "xAI Grok Imagine video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/alibaba", "description": "Alibaba DashScope Wan video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/bytedance", "description": "ByteDance Ark Seedance video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/jimeng", "description": "Jimeng video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/luma_ai", "description": "Luma Dream Machine video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/minimax", "description": "MiniMax Hailuo video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/pixverse", "description": "PixVerse video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/runway", "description": "Runway text-to-video and image-to-video APIs exposed through Cloud Router vendor routing."},
            {"name": "Videos/zhipu", "description": "Zhipu CogVideoX video generation APIs exposed through Cloud Router vendor routing."},
            {"name": "Recharge", "description": "API-key recharge APIs a relay exposes to its own callers: balance, recharge packages, and recharge orders."},
        ]

    def _paths(self) -> dict[str, Any]:
        paths: dict[str, Any] = {}
        # Models is part of the flexible bearer channel: the same credential may
        # be a gateway API key or an SDKWork IAM login auth token, and an
        # auth-token caller may pair the dual-token session access token.
        access_token_header = self._header_param(
            "Access-Token",
            (
                "Optional dual-token session access token that pairs with an SDKWork IAM "
                "login auth token in `Authorization`. Cloud Router API key credentials do "
                "not need it."
            ),
            required=False,
        )
        models_channel_query = self._query_param(
            "channel",
            (
                "Model channel to list. Defaults to `llm`. Video, image, audio, music, "
                "sound-effect and embedding models are returned only when their channel is "
                "requested explicitly. Models disabled in the admin Models page "
                "(`ai_model.status` inactive) are omitted; that state is read from the "
                "database and cached for 15 minutes."
            ),
            {
                "type": "string",
                "enum": [
                    "llm",
                    "image",
                    "video",
                    "audio",
                    "music",
                    "sound_effect",
                    "embedding",
                ],
                "default": "llm",
            },
        )
        paths["/v1/models"] = {
            "get": self._operation(
                "Models",
                "listModels",
                "List models",
                (
                    "Lists the Cloud Router model catalog: every vendor published by "
                    "`sdkwork-models`, regardless of the caller's account group. The list "
                    "defaults to the `llm` channel; media and embedding models are returned "
                    "only when `channel` selects their channel. Models the admin disabled "
                    "in the Models page (`ai_model.status` inactive) are omitted; the enabled "
                    "set is read from the database and cached for 15 minutes. The bearer credential may "
                    "be a Cloud Router API key (`sk-`/`sp-` prefix) or an SDKWork IAM login "
                    "auth token; an auth-token caller may also send the paired dual-token "
                    "session access token in the optional `Access-Token` header."
                ),
                None,
                "OpenAiModelList",
                parameters=[models_channel_query, access_token_header],
            )
        }
        paths["/v1/models/{model}"] = {
            "get": self._operation(
                "Models",
                "retrieveModel",
                "Retrieve model",
                (
                    "Retrieves one model from the Cloud Router catalog. The bearer credential "
                    "may be a Cloud Router API key (`sk-`/`sp-` prefix) or an SDKWork IAM login "
                    "auth token; an auth-token caller may also send the paired dual-token "
                    "session access token in the optional `Access-Token` header."
                ),
                None,
                "OpenAiModel",
                parameters=[
                    self._path_param("model", "Model identifier or catalog key."),
                    access_token_header,
                ],
            ),
        }
        paths["/v1/models/{model}/groups"] = {
            "get": self._operation(
                "Models",
                "listModelGroups",
                "List model account groups",
                (
                    "Lists the account groups the authenticated caller can route one model "
                    "through, in failover priority order, with `defaultForModel` marking the "
                    "group a request without an account-group override selects. The bearer "
                    "credential may be a Cloud Router API key (`sk-`/`sp-` prefix) or an "
                    "SDKWork IAM login auth token; an auth-token caller may also send the "
                    "paired dual-token session access token in the optional `Access-Token` header."
                ),
                None,
                "OpenAiModelGroupList",
                parameters=[
                    self._path_param("model", "Model identifier or catalog key."),
                    access_token_header,
                ],
            ),
        }
        paths["/v1/completions"] = {"post": self._operation("Completions", "createCompletion", "Create completion", "Creates a legacy text completion through an OpenAI-compatible request.", "JsonObject", "JsonObject")}
        paths["/v1/moderations"] = {"post": self._operation("Moderations", "createModeration", "Create moderation", "Classifies text or multimodal input through an OpenAI-compatible moderation request.", "JsonObject", "JsonObject")}
        paths["/v1/tools/search"] = {
            "post": self._deepseek_web_tool_operation(
                "searchWeb",
                "Search the web",
                (
                    "Searches the live web for a query and returns structured results. Query "
                    "operators (site:, -site:, -term, -\"exact phrase\", \"exact phrase\", lang:, "
                    "after:, before:) are forwarded unchanged to the DeepSeek search engine. "
                    "Billing is per successful request and independent of count: a request that "
                    "returns an empty `results` array is not billed, and raising `count` never "
                    "changes the price. DeepSeek limits Search to 5 requests per second per "
                    "account, counted independently of Fetch."
                ),
                "OpenAiDeepSeekWebSearchRequest",
                "OpenAiDeepSeekWebSearchResponse",
                surface="search",
            )
        }
        paths["/v1/tools/fetch"] = {
            "post": self._deepseek_web_tool_operation(
                "fetchWeb",
                "Fetch a web page",
                (
                    "Fetches a single web page and returns its title and content as Markdown. "
                    "Results depend on the target site's availability and access policy; blocked "
                    "or unextractable pages answer 404. Billing is per successful request: a fetch "
                    "that returns no extractable body is not billed. DeepSeek limits Fetch to 5 "
                    "requests per second per account, counted independently of Search, and the "
                    "target host may impose its own per-domain limit."
                ),
                "OpenAiDeepSeekWebFetchRequest",
                "OpenAiDeepSeekWebFetchResponse",
                surface="fetch",
            )
        }
        paths["/v1/responses"] = {"post": self._operation("Responses", "createResponse", "Create response", "Creates a model response through an OpenAI-compatible Responses API request.", "OpenAiResponsesRequest", "OpenAiResponse")}
        paths["/v1/responses/input_tokens"] = {"post": self._operation("Responses", "countResponseInputTokens", "Count response input tokens", "Counts input tokens for a Responses API request when supported by the selected upstream.", "JsonObject", "JsonObject")}
        paths["/v1/responses/compact"] = {"post": self._operation("Responses", "compactResponse", "Compact response", "Compacts response input or conversation state when supported by the selected upstream.", "JsonObject", "JsonObject")}
        paths["/v1/responses/{response_id}"] = {
            "get": self._operation("Responses", "retrieveResponse", "Retrieve response", "Retrieves a stored response when the selected upstream supports response retrieval.", None, "JsonObject", parameters=[self._path_param("response_id", "Response identifier."), self._include_query_param()]),
            "delete": self._operation("Responses", "deleteResponse", "Delete response", "Deletes a stored response when the selected upstream supports response deletion.", None, "DeleteResult", parameters=[self._path_param("response_id", "Response identifier.")]),
        }
        paths["/v1/responses/{response_id}/cancel"] = {"post": self._operation("Responses", "cancelResponse", "Cancel response", "Cancels an in-progress response when the selected upstream supports cancellation.", None, "JsonObject", parameters=[self._path_param("response_id", "Response identifier.")])}
        paths["/v1/responses/{response_id}/input_items"] = {"get": self._operation("Responses", "listResponseInputItems", "List response input items", "Lists input items for a stored response when supported by the selected upstream.", None, "JsonObject", parameters=[self._path_param("response_id", "Response identifier."), *self._list_pagination_params(), self._include_query_param()])}
        paths["/v1/chat/completions"] = {
            "get": self._operation("Chat", "listChatCompletions", "List stored chat completions", "Lists stored chat completions when the selected upstream supports stored chat completion retrieval.", None, "JsonObject", parameters=[*self._list_pagination_params(), self._query_param("model", "Filter stored chat completions by model id."), self._query_param("metadata", "Filter stored chat completions by metadata key-value query supported by the selected upstream.")]),
            "post": self._operation("Chat", "createChatCompletion", "Create chat completion", "Creates a chat completion through an OpenAI-compatible chat request.", "OpenAiChatCompletionRequest", "OpenAiChatCompletion"),
        }
        paths["/v1/chat/completions/{completion_id}"] = {
            "get": self._operation("Chat", "retrieveChatCompletion", "Retrieve stored chat completion", "Retrieves a stored chat completion when the selected upstream supports retrieval.", None, "JsonObject", parameters=[self._path_param("completion_id", "Stored chat completion identifier.")]),
            "post": self._operation("Chat", "modifyChatCompletion", "Modify stored chat completion", "Modifies stored chat completion metadata when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("completion_id", "Stored chat completion identifier.")]),
            "delete": self._operation("Chat", "deleteChatCompletion", "Delete stored chat completion", "Deletes a stored chat completion when supported by the selected upstream.", None, "DeleteResult", parameters=[self._path_param("completion_id", "Stored chat completion identifier.")]),
        }
        paths["/v1/chat/completions/{completion_id}/messages"] = {"get": self._operation("Chat", "listChatCompletionMessages", "List stored chat completion messages", "Lists messages for a stored chat completion when supported by the selected upstream.", None, "JsonObject", parameters=[self._path_param("completion_id", "Stored chat completion identifier."), *self._list_pagination_params()])}
        paths["/v1/embeddings"] = {"post": self._operation("Embeddings", "createEmbedding", "Create embeddings", "Creates embeddings through an OpenAI-compatible embeddings request.", "OpenAiEmbeddingsRequest", "OpenAiEmbeddingList")}
        paths["/v1/images/generations"] = {"post": self._operation("Images", "createImage", "Create image", "Creates images through an OpenAI-compatible image generation request.", "OpenAiImageGenerationRequest", "JsonObject")}
        paths["/v1/images/edits"] = {"post": self._operation("Images", "createImageEdit", "Create image edit", "Edits images through an OpenAI-compatible image edit request. Multipart payloads are forwarded when provider relays are configured.", "OpenAiImageEditRequest", "JsonObject", multipart_schema="OpenAiImageEditMultipartRequest")}
        paths["/v1/images/variations"] = {"post": self._operation("Images", "createImageVariation", "Create image variation", "Creates image variations through an OpenAI-compatible image variation request.", "OpenAiImageVariationRequest", "JsonObject", multipart_schema="OpenAiImageVariationMultipartRequest")}
        paths["/v1/videos"] = {
            "get": self._operation("Videos", "listVideos", "List videos", "Lists generated videos when supported by the selected upstream.", None, "JsonObject", parameters=self._list_pagination_params()),
            "post": self._operation("Videos", "createVideo", "Create video", "Creates a video generation task through an OpenAI-compatible video request.", "JsonObject", "JsonObject"),
        }
        paths["/v1/videos/characters"] = {"post": self._operation("Videos", "createVideoCharacter", "Create video character", "Creates a reusable video character when supported by the selected upstream.", "JsonObject", "JsonObject", multipart_schema="ProviderMultipartRequest")}
        paths["/v1/videos/characters/{character_id}"] = {"get": self._operation("Videos", "retrieveVideoCharacter", "Retrieve video character", "Retrieves video character metadata.", None, "JsonObject", parameters=[self._path_param("character_id", "Video character identifier.")])}
        paths["/v1/videos/edits"] = {"post": self._operation("Videos", "editVideo", "Edit video", "Creates a video edit request when supported by the selected upstream.", "JsonObject", "JsonObject")}
        paths["/v1/videos/extensions"] = {"post": self._operation("Videos", "extendVideo", "Extend video", "Creates a video extension request when supported by the selected upstream.", "JsonObject", "JsonObject")}
        paths["/v1/videos/{video_id}"] = {
            "get": self._operation("Videos", "retrieveVideo", "Retrieve video", "Retrieves video metadata.", None, "JsonObject", parameters=[self._path_param("video_id", "Video identifier.")]),
            "delete": self._operation("Videos", "deleteVideo", "Delete video", "Deletes a video.", None, "DeleteResult", parameters=[self._path_param("video_id", "Video identifier.")]),
        }
        paths["/v1/videos/{video_id}/content"] = {"get": self._operation("Videos", "retrieveVideoContent", "Retrieve video content", "Retrieves generated video bytes.", None, "BinaryResponse", parameters=[self._path_param("video_id", "Video identifier.")])}
        paths["/v1/videos/{video_id}/remix"] = {"post": self._operation("Videos", "remixVideo", "Remix video", "Creates a video remix request when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("video_id", "Video identifier.")])}
        paths["/v1/audio/speech"] = {"post": self._operation("Audio", "createSpeech", "Create speech", "Creates speech audio through an OpenAI-compatible text-to-speech request.", "JsonObject", "BinaryResponse")}
        paths["/v1/audio/voices"] = {
            "get": self._operation("Audio", "listVoices", "List voices", "Lists available text-to-speech voices when supported by the selected upstream.", None, "JsonObject", parameters=self._list_pagination_params()),
            "post": self._operation("Audio", "createVoice", "Create voice", "Creates a voice when supported by the selected upstream.", "JsonObject", "JsonObject", multipart_schema="ProviderMultipartRequest"),
        }
        paths["/v1/audio/voices/{voice_id}"] = {"get": self._operation("Audio", "retrieveVoice", "Retrieve voice", "Retrieves voice metadata when supported by the selected upstream.", None, "JsonObject", parameters=[self._path_param("voice_id", "Voice identifier.")])}
        paths["/v1/audio/voice_consents"] = {
            "get": self._operation("Audio", "listVoiceConsents", "List voice consents", "Lists voice consent records when supported by the selected upstream.", None, "JsonObject", parameters=self._list_pagination_params()),
            "post": self._operation("Audio", "createVoiceConsent", "Create voice consent", "Creates a voice consent record when supported by the selected upstream.", "JsonObject", "JsonObject", multipart_schema="OpenAiVoiceConsentMultipartRequest"),
        }
        paths["/v1/audio/voice_consents/{consent_id}"] = {
            "get": self._operation("Audio", "retrieveVoiceConsent", "Retrieve voice consent", "Retrieves a voice consent record when supported by the selected upstream.", None, "JsonObject", parameters=[self._path_param("consent_id", "Voice consent identifier.")]),
            "post": self._operation("Audio", "updateVoiceConsent", "Update voice consent", "Updates a voice consent record when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("consent_id", "Voice consent identifier.")]),
            "delete": self._operation("Audio", "deleteVoiceConsent", "Delete voice consent", "Deletes a voice consent record when supported by the selected upstream.", None, "DeleteResult", parameters=[self._path_param("consent_id", "Voice consent identifier.")]),
        }
        paths["/v1/audio/transcriptions"] = {"post": self._operation("Audio", "createTranscription", "Create transcription", "Transcribes audio through an OpenAI-compatible transcription request.", "OpenAiAudioTranscriptionRequest", "JsonObject", multipart_schema="OpenAiAudioTranscriptionMultipartRequest")}
        paths["/v1/audio/translations"] = {"post": self._operation("Audio", "createTranslation", "Create translation", "Translates audio through an OpenAI-compatible translation request.", "OpenAiAudioTranslationRequest", "JsonObject", multipart_schema="OpenAiAudioTranslationMultipartRequest")}
        paths["/v1/files"] = {
            "get": self._operation("Files", "listFiles", "List files", "Lists files available to the caller.", None, "JsonObject", parameters=self._list_pagination_params()),
            "post": self._operation("Files", "uploadFile", "Upload file", "Uploads a file for OpenAI-compatible file-backed APIs.", None, "JsonObject", multipart_schema="OpenAiFileUploadRequest"),
        }
        paths["/v1/files/{file_id}"] = {
            "get": self._operation("Files", "retrieveFile", "Retrieve file", "Retrieves file metadata.", None, "JsonObject", parameters=[self._path_param("file_id", "File identifier.")]),
            "delete": self._operation("Files", "deleteFile", "Delete file", "Deletes a file.", None, "DeleteResult", parameters=[self._path_param("file_id", "File identifier.")]),
        }
        paths["/v1/files/{file_id}/content"] = {"get": self._operation("Files", "retrieveFileContent", "Retrieve file content", "Retrieves file bytes.", None, "BinaryResponse", parameters=[self._path_param("file_id", "File identifier.")])}
        paths["/v1/vector_stores"] = {"get": self._operation("Vector Stores", "listVectorStores", "List vector stores", "Lists vector stores.", None, "JsonObject", parameters=self._list_pagination_params()), "post": self._operation("Vector Stores", "createVectorStore", "Create vector store", "Creates a vector store.", "JsonObject", "JsonObject")}
        paths["/v1/vector_stores/{vector_store_id}"] = {"get": self._operation("Vector Stores", "retrieveVectorStore", "Retrieve vector store", "Retrieves a vector store.", None, "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier.")]), "post": self._operation("Vector Stores", "modifyVectorStore", "Modify vector store", "Modifies a vector store.", "JsonObject", "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier.")]), "delete": self._operation("Vector Stores", "deleteVectorStore", "Delete vector store", "Deletes a vector store.", None, "DeleteResult", parameters=[self._path_param("vector_store_id", "Vector store identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/search"] = {"post": self._operation("Vector Stores", "searchVectorStore", "Search vector store", "Searches a vector store through an OpenAI-compatible vector search request.", "JsonObject", "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/files"] = {"get": self._operation("Vector Stores", "listVectorStoreFiles", "List vector store files", "Lists files in a vector store.", None, "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier."), *self._list_pagination_params()]), "post": self._operation("Vector Stores", "createVectorStoreFile", "Create vector store file", "Adds a file to a vector store.", "JsonObject", "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/files/{file_id}"] = {"get": self._operation("Vector Stores", "retrieveVectorStoreFile", "Retrieve vector store file", "Retrieves a vector store file.", None, "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier."), self._path_param("file_id", "File identifier.")]), "post": self._operation("Vector Stores", "modifyVectorStoreFile", "Modify vector store file", "Modifies vector store file attributes when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier."), self._path_param("file_id", "File identifier.")]), "delete": self._operation("Vector Stores", "deleteVectorStoreFile", "Delete vector store file", "Deletes a vector store file.", None, "DeleteResult", parameters=[self._path_param("vector_store_id", "Vector store identifier."), self._path_param("file_id", "File identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/file_batches"] = {"post": self._operation("Vector Stores", "createVectorStoreFileBatch", "Create vector store file batch", "Creates a vector store file batch.", "JsonObject", "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/file_batches/{batch_id}"] = {"get": self._operation("Vector Stores", "retrieveVectorStoreFileBatch", "Retrieve vector store file batch", "Retrieves a vector store file batch.", None, "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier."), self._path_param("batch_id", "Batch identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/file_batches/{batch_id}/cancel"] = {"post": self._operation("Vector Stores", "cancelVectorStoreFileBatch", "Cancel vector store file batch", "Cancels a vector store file batch.", None, "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier."), self._path_param("batch_id", "Batch identifier.")])}
        paths["/v1/vector_stores/{vector_store_id}/file_batches/{batch_id}/files"] = {"get": self._operation("Vector Stores", "listVectorStoreFileBatchFiles", "List vector store file batch files", "Lists files in a vector store file batch.", None, "JsonObject", parameters=[self._path_param("vector_store_id", "Vector store identifier."), self._path_param("batch_id", "Batch identifier."), *self._list_pagination_params()])}
        paths["/v1/assistants"] = {"get": self._operation("Assistants", "listAssistants", "List assistants", "Lists assistants.", None, "JsonObject", parameters=self._list_pagination_params()), "post": self._operation("Assistants", "createAssistant", "Create assistant", "Creates an assistant.", "JsonObject", "JsonObject")}
        paths["/v1/assistants/{assistant_id}"] = {"get": self._operation("Assistants", "retrieveAssistant", "Retrieve assistant", "Retrieves an assistant.", None, "JsonObject", parameters=[self._path_param("assistant_id", "Assistant identifier.")]), "post": self._operation("Assistants", "modifyAssistant", "Modify assistant", "Modifies an assistant.", "JsonObject", "JsonObject", parameters=[self._path_param("assistant_id", "Assistant identifier.")]), "delete": self._operation("Assistants", "deleteAssistant", "Delete assistant", "Deletes an assistant.", None, "DeleteResult", parameters=[self._path_param("assistant_id", "Assistant identifier.")])}
        paths["/v1/threads"] = {"post": self._operation("Assistants", "createThread", "Create thread", "Creates a thread.", "JsonObject", "JsonObject")}
        paths["/v1/threads/runs"] = {"post": self._operation("Assistants", "createThreadAndRun", "Create thread and run", "Creates a thread and starts a run in one OpenAI-compatible request.", "JsonObject", "JsonObject")}
        paths["/v1/threads/{thread_id}"] = {"get": self._operation("Assistants", "retrieveThread", "Retrieve thread", "Retrieves a thread.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier.")]), "post": self._operation("Assistants", "modifyThread", "Modify thread", "Modifies a thread.", "JsonObject", "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier.")]), "delete": self._operation("Assistants", "deleteThread", "Delete thread", "Deletes a thread.", None, "DeleteResult", parameters=[self._path_param("thread_id", "Thread identifier.")])}
        paths["/v1/threads/{thread_id}/messages"] = {"get": self._operation("Assistants", "listMessages", "List thread messages", "Lists messages in a thread.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), *self._list_pagination_params()]), "post": self._operation("Assistants", "createMessage", "Create thread message", "Creates a message in a thread.", "JsonObject", "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier.")])}
        paths["/v1/threads/{thread_id}/messages/{message_id}"] = {"get": self._operation("Assistants", "retrieveMessage", "Retrieve thread message", "Retrieves a thread message.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("message_id", "Message identifier.")]), "post": self._operation("Assistants", "modifyMessage", "Modify thread message", "Modifies a thread message.", "JsonObject", "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("message_id", "Message identifier.")]), "delete": self._operation("Assistants", "deleteMessage", "Delete thread message", "Deletes a thread message when supported by the selected upstream.", None, "DeleteResult", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("message_id", "Message identifier.")])}
        paths["/v1/threads/{thread_id}/runs"] = {"get": self._operation("Assistants", "listRuns", "List thread runs", "Lists runs in a thread.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), *self._list_pagination_params()]), "post": self._operation("Assistants", "createRun", "Create thread run", "Creates a run for a thread.", "JsonObject", "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier.")])}
        paths["/v1/threads/{thread_id}/runs/{run_id}"] = {"get": self._operation("Assistants", "retrieveRun", "Retrieve thread run", "Retrieves a thread run.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("run_id", "Run identifier.")]), "post": self._operation("Assistants", "modifyRun", "Modify thread run", "Modifies a thread run.", "JsonObject", "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("run_id", "Run identifier.")])}
        paths["/v1/threads/{thread_id}/runs/{run_id}/cancel"] = {"post": self._operation("Assistants", "cancelRun", "Cancel thread run", "Cancels a thread run.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("run_id", "Run identifier.")])}
        paths["/v1/threads/{thread_id}/runs/{run_id}/submit_tool_outputs"] = {"post": self._operation("Assistants", "submitRunToolOutputs", "Submit run tool outputs", "Submits tool outputs for a thread run.", "JsonObject", "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("run_id", "Run identifier.")])}
        paths["/v1/threads/{thread_id}/runs/{run_id}/steps"] = {"get": self._operation("Assistants", "listRunSteps", "List run steps", "Lists run steps.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("run_id", "Run identifier."), *self._list_pagination_params()])}
        paths["/v1/threads/{thread_id}/runs/{run_id}/steps/{step_id}"] = {"get": self._operation("Assistants", "retrieveRunStep", "Retrieve run step", "Retrieves a run step.", None, "JsonObject", parameters=[self._path_param("thread_id", "Thread identifier."), self._path_param("run_id", "Run identifier."), self._path_param("step_id", "Run step identifier.")])}
        paths["/v1/batches"] = {"get": self._operation("Batches", "listBatches", "List batches", "Lists batch jobs.", None, "JsonObject", parameters=self._list_pagination_params()), "post": self._operation("Batches", "createBatch", "Create batch", "Creates a batch job.", "JsonObject", "JsonObject")}
        paths["/v1/batches/{batch_id}"] = {"get": self._operation("Batches", "retrieveBatch", "Retrieve batch", "Retrieves a batch job.", None, "JsonObject", parameters=[self._path_param("batch_id", "Batch identifier.")])}
        paths["/v1/batches/{batch_id}/cancel"] = {"post": self._operation("Batches", "cancelBatch", "Cancel batch", "Cancels a batch job.", None, "JsonObject", parameters=[self._path_param("batch_id", "Batch identifier.")])}
        paths.update(self._conversation_paths())
        paths.update(self._container_paths())
        paths["/v1/uploads"] = {"post": self._operation("Uploads", "createUpload", "Create upload", "Creates an upload for multipart file transfer.", "JsonObject", "JsonObject")}
        paths["/v1/uploads/{upload_id}/parts"] = {"post": self._operation("Uploads", "addUploadPartExplicit", "Add upload part", "Adds a binary part to an upload.", None, "JsonObject", parameters=[self._path_param("upload_id", "Upload identifier.")], multipart_schema="OpenAiUploadPartMultipartRequest")}
        paths["/v1/uploads/{upload_id}/complete"] = {"post": self._operation("Uploads", "completeUpload", "Complete upload", "Completes an upload.", "JsonObject", "JsonObject", parameters=[self._path_param("upload_id", "Upload identifier.")])}
        paths["/v1/uploads/{upload_id}/cancel"] = {"post": self._operation("Uploads", "cancelUpload", "Cancel upload", "Cancels an upload.", None, "JsonObject", parameters=[self._path_param("upload_id", "Upload identifier.")])}
        paths["/v1/realtime/client_secrets"] = {"post": self._operation("Realtime", "createRealtimeClientSecret", "Create realtime client secret", "Creates an ephemeral realtime client secret.", "JsonObject", "JsonObject")}
        paths["/v1/realtime/calls"] = {"post": self._operation("Realtime", "createRealtimeCall", "Create realtime call", "Creates or starts a realtime WebRTC call using an SDP offer and returns an SDP answer when supported by the selected upstream.", "JsonObject", "SdpResponse", multipart_schema="OpenAiRealtimeCallMultipartRequest", success_status="201", success_content_type="application/sdp")}
        paths["/v1/realtime/calls/{call_id}/accept"] = {"post": self._operation("Realtime", "acceptRealtimeCall", "Accept realtime call", "Accepts an inbound realtime call when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("call_id", "Realtime call identifier.")])}
        paths["/v1/realtime/calls/{call_id}/hangup"] = {"post": self._operation("Realtime", "hangupRealtimeCall", "Hang up realtime call", "Hangs up a realtime call when supported by the selected upstream. The vendor serves this endpoint without a request body.", None, "JsonObject", parameters=[self._path_param("call_id", "Realtime call identifier.")])}
        paths["/v1/realtime/calls/{call_id}/refer"] = {"post": self._operation("Realtime", "referRealtimeCall", "Refer realtime call", "Refers or transfers a realtime call when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("call_id", "Realtime call identifier.")])}
        paths["/v1/realtime/calls/{call_id}/reject"] = {"post": self._operation("Realtime", "rejectRealtimeCall", "Reject realtime call", "Rejects an inbound realtime call when supported by the selected upstream.", "JsonObject", "JsonObject", parameters=[self._path_param("call_id", "Realtime call identifier.")])}
        paths["/v1/realtime/sessions"] = {"post": self._operation("Realtime", "createRealtimeSession", "Create realtime session", "Creates an ephemeral realtime session.", "JsonObject", "JsonObject")}
        paths["/v1/realtime/transcription_sessions"] = {"post": self._operation("Realtime", "createRealtimeTranscriptionSession", "Create realtime transcription session", "Creates an ephemeral realtime transcription session.", "JsonObject", "JsonObject")}
        paths["/v1/realtime/translations"] = {"post": self._operation("Realtime", "createRealtimeTranslationSession", "Create realtime translation session", "Creates an ephemeral realtime translation session.", "JsonObject", "JsonObject")}
        paths.update(self._provider_paths())
        return self._apply_vendor_required_headers(paths)

    def _conversation_paths(self) -> dict[str, Any]:
        return {
            "/v1/conversations": {
                "get": self._operation("Conversations", "listConversations", "List conversations", "Lists conversations when supported by the selected upstream.", None, "OpenAiConversationList", parameters=self._list_pagination_params()),
                "post": self._operation("Conversations", "createConversation", "Create conversation", "Creates a conversation.", "OpenAiConversationCreateRequest", "OpenAiConversation"),
            },
            "/v1/conversations/{conversation_id}": {
                "get": self._operation("Conversations", "retrieveConversation", "Retrieve conversation", "Retrieves a conversation.", None, "OpenAiConversation", parameters=[self._path_param("conversation_id", "Conversation identifier.")]),
                "post": self._operation("Conversations", "modifyConversation", "Modify conversation", "Modifies a conversation.", "OpenAiConversationUpdateRequest", "OpenAiConversation", parameters=[self._path_param("conversation_id", "Conversation identifier.")]),
                "delete": self._operation("Conversations", "deleteConversation", "Delete conversation", "Deletes a conversation.", None, "DeleteResult", parameters=[self._path_param("conversation_id", "Conversation identifier.")]),
            },
            "/v1/conversations/{conversation_id}/items": {
                "get": self._operation("Conversations", "listConversationItems", "List conversation items", "Lists items in a conversation.", None, "OpenAiConversationItemList", parameters=[self._path_param("conversation_id", "Conversation identifier."), *self._list_pagination_params()]),
                "post": self._operation("Conversations", "createConversationItem", "Create conversation item", "Creates an item in a conversation.", "OpenAiConversationItemCreateRequest", "OpenAiConversationItem", parameters=[self._path_param("conversation_id", "Conversation identifier.")]),
            },
            "/v1/conversations/{conversation_id}/items/{item_id}": {
                "get": self._operation("Conversations", "retrieveConversationItem", "Retrieve conversation item", "Retrieves a conversation item.", None, "OpenAiConversationItem", parameters=[self._path_param("conversation_id", "Conversation identifier."), self._path_param("item_id", "Conversation item identifier.")]),
                "delete": self._operation("Conversations", "deleteConversationItem", "Delete conversation item", "Deletes a conversation item.", None, "DeleteResult", parameters=[self._path_param("conversation_id", "Conversation identifier."), self._path_param("item_id", "Conversation item identifier.")]),
            },
        }

    def _container_paths(self) -> dict[str, Any]:
        return {
            "/v1/containers": {
                "get": self._operation("Containers", "listContainers", "List containers", "Lists containers.", None, "JsonObject", parameters=self._list_pagination_params()),
                "post": self._operation("Containers", "createContainer", "Create container", "Creates a container for tool-backed execution.", "JsonObject", "JsonObject"),
            },
            "/v1/containers/{container_id}": {
                "get": self._operation("Containers", "retrieveContainer", "Retrieve container", "Retrieves a container.", None, "JsonObject", parameters=[self._path_param("container_id", "Container identifier.")]),
                "delete": self._operation("Containers", "deleteContainer", "Delete container", "Deletes a container.", None, "DeleteResult", parameters=[self._path_param("container_id", "Container identifier.")]),
            },
            "/v1/containers/{container_id}/files": {
                "get": self._operation("Containers", "listContainerFiles", "List container files", "Lists files in a container.", None, "JsonObject", parameters=[self._path_param("container_id", "Container identifier."), *self._list_pagination_params()]),
                "post": self._operation("Containers", "createContainerFile", "Create container file", "Creates or uploads a container file.", None, "JsonObject", parameters=[self._path_param("container_id", "Container identifier.")], multipart_schema="ProviderMultipartRequest"),
            },
            "/v1/containers/{container_id}/files/{file_id}": {
                "get": self._operation("Containers", "retrieveContainerFile", "Retrieve container file", "Retrieves container file metadata.", None, "JsonObject", parameters=[self._path_param("container_id", "Container identifier."), self._path_param("file_id", "Container file identifier.")]),
                "delete": self._operation("Containers", "deleteContainerFile", "Delete container file", "Deletes a container file.", None, "DeleteResult", parameters=[self._path_param("container_id", "Container identifier."), self._path_param("file_id", "Container file identifier.")]),
            },
            "/v1/containers/{container_id}/files/{file_id}/content": {"get": self._operation("Containers", "retrieveContainerFileContent", "Retrieve container file content", "Retrieves container file bytes.", None, "BinaryResponse", parameters=[self._path_param("container_id", "Container identifier."), self._path_param("file_id", "Container file identifier.")])},
        }

    def _provider_paths(self) -> dict[str, Any]:
        return {
            "/google/v1beta/models/{model}:generateContent": {"post": self._operation("Chat/google", "googleGenerateContent", "Google Gemini generate content", "Creates Google Gemini generateContent output using the configured Google provider account.", "GoogleGenerateContentRequest", "GoogleGenerateContentResponse", parameters=[self._path_param("model", "Gemini model identifier.")], provider="google")},
            "/google/v1beta/models/{model}:streamGenerateContent": {"post": self._operation("Chat/google", "googleStreamGenerateContent", "Google Gemini stream generate content", "Creates a streamed Google Gemini generateContent response using the configured Google provider account.", "GoogleGenerateContentRequest", "GoogleGenerateContentResponse", parameters=[self._path_param("model", "Gemini model identifier.")], provider="google")},
            "/google/v1beta/models/{model}:embedContent": {"post": self._operation("Embeddings/google", "googleEmbedContent", "Google Gemini embed content", "Creates a Google Gemini embedding using the configured Google provider account.", "GoogleEmbedContentRequest", "GoogleEmbedContentResponse", parameters=[self._path_param("model", "Gemini model identifier.")], provider="google")},
            "/google/v1beta/models/{model}:batchEmbedContents": {"post": self._operation("Embeddings/google", "googleBatchEmbedContents", "Google Gemini batch embed contents", "Creates Google Gemini batch embeddings using the configured Google provider account.", "GoogleBatchEmbedContentsRequest", "GoogleBatchEmbedContentsResponse", parameters=[self._path_param("model", "Gemini model identifier.")], provider="google")},
            "/google/v1beta/models/{model}:countTokens": {"post": self._operation("Chat/google", "googleCountTokens", "Google Gemini count tokens", "Counts Google Gemini input tokens using the configured Google provider account.", "GoogleCountTokensRequest", "GoogleCountTokensResponse", parameters=[self._path_param("model", "Gemini model identifier.")], provider="google")},
            "/google/v1beta/models/{model}:generateImages": {"post": self._operation("Images/google", "googleGenerateImages", "Google Gemini image generation", "Generates images through the Gemini first-party image generation surface (including the nano-banana model branch) using the configured Google provider account.", "GeminiImageGenerationRequest", "GeminiImageGenerationResponse", parameters=[self._path_param("model", "Gemini model identifier, for example gemini-3-pro-image.")], provider="google")},
            "/google/v1beta/models/{model}:generateVideos": {"post": self._operation("Videos/google", "googleGenerateVideos", "Google Gemini video generation (Veo)", "Generates videos through the Gemini first-party Veo surface using the configured Google provider account.", "GeminiVideoGenerationRequest", "GeminiVideoOperation", parameters=[self._path_param("model", "Gemini model identifier, for example veo-3.1-generate-preview.")], provider="google")},
            "/google/v1beta/models/{model}/operations/{operation_id}": {"get": self._operation("Videos/google", "googleRetrieveVideoOperation", "Google Gemini retrieve video operation (Veo)", "Retrieves a Veo long-running video generation operation using the configured Google provider account.", None, "GeminiVideoOperation", parameters=[self._path_param("model", "Gemini model identifier."), self._path_param("operation_id", "Veo long-running operation identifier.")], provider="google")},
            "/google/v1beta/files": {
                "get": self._operation("Files/google", "googleListFiles", "Google Gemini list files", "Lists Google Gemini files using the configured Google provider account.", None, "GoogleFileListResponse", parameters=self._google_list_query_params(), provider="google"),
                "post": self._operation("Files/google", "googleUploadFile", "Google Gemini upload file", "Uploads a Google Gemini file using the configured Google provider account.", None, "GoogleFile", provider="google", multipart_schema="GoogleFileUploadMultipartRequest"),
            },
            "/google/v1beta/files/{file_id}": {"get": self._operation("Files/google", "googleRetrieveFile", "Google Gemini retrieve file", "Retrieves Google Gemini file metadata using the configured Google provider account.", None, "GoogleFile", parameters=[self._path_param("file_id", "Gemini file identifier.")], provider="google"), "delete": self._operation("Files/google", "googleDeleteFile", "Google Gemini delete file", "Deletes Google Gemini file metadata using the configured Google provider account.", None, "GoogleEmptyResponse", parameters=[self._path_param("file_id", "Gemini file identifier.")], provider="google")},
            "/google/v1beta/cachedContents": {
                "get": self._operation("Responses/google", "googleListCachedContents", "Google Gemini list cached contents", "Lists Google Gemini cached contents using the configured Google provider account.", None, "GoogleCachedContentListResponse", parameters=self._google_list_query_params(), provider="google"),
                "post": self._operation("Responses/google", "googleCreateCachedContent", "Google Gemini create cached content", "Creates Google Gemini cached content using the configured Google provider account.", "GoogleCachedContentCreateRequest", "GoogleCachedContent", provider="google"),
            },
            "/google/v1beta/cachedContents/{cached_content_id}": {"get": self._operation("Responses/google", "googleRetrieveCachedContent", "Google Gemini retrieve cached content", "Retrieves Google Gemini cached content using the configured Google provider account.", None, "GoogleCachedContent", parameters=[self._path_param("cached_content_id", "Gemini cached content identifier.")], provider="google"), "delete": self._operation("Responses/google", "googleDeleteCachedContent", "Google Gemini cached content", "Deletes Google Gemini cached content using the configured Google provider account.", None, "GoogleEmptyResponse", parameters=[self._path_param("cached_content_id", "Gemini cached content identifier.")], provider="google")},
            "/anthropic/v1/messages": {"post": self._operation("Chat/anthropic", "anthropicCreateMessage", "Anthropic Claude message", "Creates an Anthropic Messages API response using the configured Anthropic provider account.", "AnthropicMessageCreateRequest", "AnthropicMessage", provider="anthropic")},
            "/anthropic/v1/messages/count_tokens": {"post": self._operation("Chat/anthropic", "anthropicCountMessageTokens", "Anthropic count message tokens", "Counts Anthropic message tokens using the configured Anthropic provider account.", "AnthropicCountMessageTokensRequest", "AnthropicCountMessageTokensResponse", provider="anthropic")},
            "/anthropic/v1/messages/batches": {
                "get": self._operation("Batches/anthropic", "anthropicListMessageBatches", "Anthropic list message batches", "Lists Anthropic message batches using the configured Anthropic provider account.", None, "AnthropicMessageBatchListResponse", parameters=self._anthropic_list_query_params(), provider="anthropic"),
                "post": self._operation("Batches/anthropic", "anthropicCreateMessageBatch", "Anthropic create message batch", "Creates an Anthropic message batch using the configured Anthropic provider account.", "AnthropicMessageBatchCreateRequest", "AnthropicMessageBatch", provider="anthropic"),
            },
            "/anthropic/v1/messages/batches/{batch_id}": {"get": self._operation("Batches/anthropic", "anthropicRetrieveMessageBatch", "Anthropic retrieve message batch", "Retrieves an Anthropic message batch using the configured Anthropic provider account.", None, "AnthropicMessageBatch", parameters=[self._path_param("batch_id", "Anthropic message batch identifier.")], provider="anthropic")},
            "/anthropic/v1/messages/batches/{batch_id}/cancel": {"post": self._operation("Batches/anthropic", "anthropicCancelMessageBatch", "Anthropic cancel message batch", "Cancels an Anthropic message batch using the configured Anthropic provider account.", None, "AnthropicMessageBatch", parameters=[self._path_param("batch_id", "Anthropic message batch identifier.")], provider="anthropic")},
            "/anthropic/v1/files": {
                "get": self._operation("Files/anthropic", "anthropicListFiles", "Anthropic list files", "Lists Anthropic files using the configured Anthropic provider account.", None, "AnthropicFileListResponse", parameters=self._anthropic_list_query_params(), provider="anthropic"),
                "post": self._operation("Files/anthropic", "anthropicUploadFile", "Anthropic upload file", "Uploads an Anthropic file using the configured Anthropic provider account.", None, "AnthropicFile", provider="anthropic", multipart_schema="AnthropicFileUploadMultipartRequest"),
            },
            "/anthropic/v1/files/{file_id}": {"get": self._operation("Files/anthropic", "anthropicRetrieveFile", "Anthropic retrieve file", "Retrieves an Anthropic file using the configured Anthropic provider account.", None, "AnthropicFile", parameters=[self._path_param("file_id", "Anthropic file identifier.")], provider="anthropic"), "delete": self._operation("Files/anthropic", "anthropicDeleteFile", "Anthropic delete file", "Deletes an Anthropic file using the configured Anthropic provider account.", None, "AnthropicDeleteResponse", parameters=[self._path_param("file_id", "Anthropic file identifier.")], provider="anthropic")},
            "/anthropic/v1/files/{file_id}/content": {"get": self._operation("Files/anthropic", "anthropicRetrieveFileContent", "Anthropic retrieve file content", "Retrieves Anthropic file content using the configured Anthropic provider account.", None, "BinaryResponse", parameters=[self._path_param("file_id", "Anthropic file identifier.")], provider="anthropic")},
            "/volcengine/api/v3/contents/generations/tasks": {"post": self._operation("Videos/volcengine", "volcengineCreateContentGenerationTask", "Volcengine Ark content generation task", "Creates a Volcengine Ark video generation task through the official `/api/v3/contents/generations/tasks` contract using the configured Volcengine provider account.", "VolcengineContentGenerationTaskCreateRequest", "VolcengineContentGenerationTaskCreateResponse", provider="volcengine")},
            "/volcengine/api/v3/contents/generations/tasks/{task_id}": {"get": self._operation("Videos/volcengine", "volcengineRetrieveContentGenerationTask", "Volcengine Ark retrieve content generation task", "Queries a Volcengine Ark video generation task through the official `/api/v3/contents/generations/tasks/{task_id}` contract using the configured Volcengine provider account.", None, "VolcengineContentGenerationTask", parameters=[self._path_param("task_id", "Volcengine content generation task identifier.")], provider="volcengine")},
            "/volcengine/api/v3/images/generations": {"post": self._operation("Images/volcengine", "volcengineCreateImageGeneration", "Volcengine Ark image generation", "Creates a Volcengine Ark Seedream image generation through the official `/api/v3/images/generations` contract using the configured Volcengine provider account.", "VolcengineImageGenerationRequest", "VolcengineImageGenerationResponse", provider="volcengine")},
            "/volcengine/api/v3/audio/speech": {"post": self._operation("Audio/volcengine", "volcengineCreateSpeech", "Volcengine create speech", "Synthesizes speech through the Volcengine Ark audio speech surface using the configured Volcengine provider account.", "OpenAiSpeechCreateRequest", "BinaryResponse", provider="volcengine")},
            "/suno/v1/music/generations": {"post": self._operation("Music/suno", "sunoCreateMusicGeneration", "Suno music generation", "Creates a Suno-compatible music generation using the configured Suno provider account.", "SunoMusicGenerationRequest", "SunoMusicGenerationResponse", provider="suno")},
            "/suno/v1/music/generations/{task_id}": {"get": self._operation("Music/suno", "sunoRetrieveMusicGeneration", "Suno retrieve music generation", "Retrieves a Suno-compatible music generation task using the configured Suno provider account.", None, "SunoMusicGenerationTaskResponse", parameters=[self._path_param("task_id", "Suno task identifier.")], provider="suno")},
            "/mureka/v1/song/generate": {"post": self._operation("Music/mureka", "murekaCreateMusicGeneration", "Mureka song generation", "Creates a Mureka song generation using the configured Mureka provider account.", "MurekaMusicGenerationRequest", "MurekaMusicGenerationTask", provider="mureka")},
            "/mureka/v1/song/query/{task_id}": {"get": self._operation("Music/mureka", "murekaRetrieveMusicGeneration", "Mureka retrieve song generation", "Retrieves a Mureka song generation task using the configured Mureka provider account.", None, "MurekaMusicGenerationTask", parameters=[self._path_param("task_id", "Mureka task identifier.")], provider="mureka")},
            "/elevenlabs/v1/sound-generation": {"post": self._operation("Audio/elevenlabs", "elevenlabsCreateSoundGeneration", "Generate sound effect", "Generates a sound effect from a text description through the ElevenLabs-compatible sound generation surface.", "ElevenLabsSoundGenerationRequest", "ElevenLabsSoundGenerationResponse", parameters=[self._query_param("output_format", "Requested output audio format, for example mp3_44100_128.")], provider="elevenlabs")},
            "/elevenlabs/v1/text-to-speech/{voice_id}": {"post": self._operation("Audio/elevenlabs", "elevenlabsCreateTextToSpeech", "Synthesize speech", "Synthesizes speech for the given voice through the ElevenLabs-compatible text-to-speech surface.", "ElevenLabsTextToSpeechRequest", "ElevenLabsTextToSpeechResponse", parameters=[self._path_param("voice_id", "ElevenLabs voice identifier."), self._query_param("output_format", "Requested output audio format, for example mp3_44100_128.")], provider="elevenlabs")},
            "/minimax/v1/music_generation": {"post": self._operation("Music/minimax", "minimaxCreateMusicGeneration", "Minimax create music generation", "Generates music through the MiniMax-compatible music generation surface using the configured MiniMax provider account.", "MiniMaxMusicGenerationRequest", "MiniMaxMusicGenerationResponse", provider="minimax")},
            "/minimax/v1/t2a_v2": {"post": self._operation("Audio/minimax", "minimaxCreateSpeech", "MiniMax speech synthesis", "Synthesizes speech through the MiniMax T2A v2 surface using the configured MiniMax provider account. The vendor returns hex-encoded audio in data.audio; callers that need an account group id append ?GroupId=.", "MinimaxTextToSpeechRequest", "MinimaxTextToSpeechResponse", provider="minimax")},
            "/elevenlabs/v1/voices/add": {"post": self._operation("Audio/elevenlabs", "elevenlabsCreateVoiceClone", "Create an instant voice clone", "Clones a voice from uploaded audio samples through the ElevenLabs instant voice cloning surface (`POST /v1/voices/add`). The vendor accepts a multipart/form-data body carrying the display name and the sample files, and answers with the new voice id.", None, "ElevenLabsVoiceAddResponse", provider="elevenlabs", multipart_schema="ElevenLabsVoiceAddRequest")},
            "/elevenlabs/v1/music": {"post": self._operation("Music/elevenlabs", "elevenlabsCreateMusicGeneration", "ElevenLabs music generation", "Generates a music track from a prompt or a composition plan through the ElevenLabs music surface using the configured ElevenLabs provider account.", "ElevenLabsMusicGenerationRequest", "BinaryResponse", parameters=[self._query_param("output_format", "Requested output audio format, for example mp3_44100_128.")], provider="elevenlabs", success_content_type="audio/mpeg")},
            "/minimax/v1/image_generation": {"post": self._operation("Images/minimax", "minimaxCreateImageGeneration", "MiniMax image generation", "Creates a MiniMax image generation using the configured MiniMax provider account.", "MinimaxImageGenerationRequest", "MinimaxImageGenerationResponse", provider="minimax")},
            "/minimax/v1/video_generation": {"post": self._operation("Videos/minimax", "minimaxCreateVideoGeneration", "MiniMax video generation", "Creates a MiniMax video generation task using the configured MiniMax provider account.", "MinimaxVideoGenerationRequest", "MinimaxVideoGenerationTask", provider="minimax")},
            "/minimax/v1/query/video_generation": {"get": self._operation("Videos/minimax", "minimaxRetrieveVideoGeneration", "MiniMax retrieve video generation task", "Retrieves a MiniMax video generation task by task id using the configured MiniMax provider account.", None, "MinimaxVideoGenerationTask", parameters=[self._query_param("task_id", "MiniMax video generation task identifier returned by the submit call.")], provider="minimax")},
            "/minimax/v1/files/retrieve": {"get": self._operation("Videos/minimax", "minimaxRetrieveVideoFile", "MiniMax retrieve video file", "Resolves the download URL for a generated MiniMax video file from its file id using the configured MiniMax provider account.", None, "MinimaxFileRetrieveResponse", parameters=[self._query_param("file_id", "MiniMax file identifier returned by the task query.")], provider="minimax")},
            "/xai/v1/images/generations": {"post": self._operation("Images/xai", "xaiCreateImageGeneration", "xAI Grok Imagine image generation", "Generates an image from a prompt through the xAI Grok Imagine image API using the configured xAI provider account.", "XaiImageGenerationRequest", "XaiImageGenerationResponse", provider="xai")},
            "/xai/v1/images/edits": {"post": self._operation("Images/xai", "xaiCreateImageEdit", "xAI Grok Imagine image edit", "Edits one or more input images from a prompt through the xAI Grok Imagine image API using the configured xAI provider account.", "XaiImageEditRequest", "XaiImageGenerationResponse", provider="xai")},
            "/xai/v1/images/{request_id}": {"get": self._operation("Images/xai", "xaiRetrieveImageGeneration", "xAI Grok Imagine retrieve deferred image", "Polls a deferred Grok Imagine image generation: the upstream answers 202 while pending, 200 with data when done, and a body error when failed.", None, "XaiDeferredImageResponse", parameters=[self._path_param("request_id", "Deferred image request identifier returned by a deferred: true generation.")], provider="xai", extra_success_statuses=[("202", "Accepted: the deferred image is still being generated; poll again.")])},
            "/xai/v1/videos/generations": {"post": self._operation("Videos/xai", "xaiCreateVideoGeneration", "xAI Grok Imagine video generation", "Generates a video from a text prompt and optionally an image through the xAI Grok Imagine video API using the configured xAI provider account.", "XaiVideoGenerationRequest", "XaiVideoStartResponse", provider="xai")},
            "/xai/v1/videos/edits": {"post": self._operation("Videos/xai", "xaiCreateVideoEdit", "xAI Grok Imagine video edit", "Edits an input video from a prompt through the xAI Grok Imagine video API using the configured xAI provider account.", "XaiVideoEditRequest", "XaiVideoStartResponse", provider="xai")},
            "/xai/v1/videos/extensions": {"post": self._operation("Videos/xai", "xaiCreateVideoExtension", "xAI Grok Imagine video extension", "Extends an input video by generating continuation content through the xAI Grok Imagine video API using the configured xAI provider account.", "XaiVideoExtensionRequest", "XaiVideoStartResponse", provider="xai")},
            "/xai/v1/videos/{request_id}": {"get": self._operation("Videos/xai", "xaiRetrieveVideoGeneration", "xAI Grok Imagine retrieve video generation", "Retrieves a deferred Grok Imagine video generation by request id using the configured xAI provider account.", None, "XaiVideoGenerationTask", parameters=[self._path_param("request_id", "Grok Imagine video request identifier returned by the generation, edit, or extension call.")], provider="xai")},
            "/kling/v1/audio/text-to-audio": {"post": self._operation("Audio/kling", "klingCreateTextToAudio", "Kling text to audio", "Creates a Kling text-to-sound-effect task. The vendor requires `prompt` and a `duration` between 3 and 10 seconds.", "KlingSoundGenerationRequest", "KlingAudioTask", provider="kling")},
            "/kling/v1/audio/text-to-audio/{task_id}": {"get": self._operation("Audio/kling", "klingRetrieveTextToAudio", "Kling retrieve text to audio task", "Retrieves a Kling text-to-audio task by the task id the creation call returned.", None, "KlingAudioTask", parameters=[self._path_param("task_id", "Kling audio task identifier.")], provider="kling")},
            "/kling/v1/audio/video-to-audio": {"post": self._operation("Audio/kling", "klingCreateVideoToAudio", "Kling video to audio", "Creates a Kling video-to-sound-effect task from a source video.", "KlingVideoToAudioRequest", "KlingAudioTask", provider="kling")},
            "/vidu/ent/v2/text2audio": {"post": self._operation("Audio/vidu", "viduCreateTextToAudio", "Vidu text to audio", "Creates a Vidu text-to-audio task using the configured Vidu provider account.", "ViduTextToAudioRequest", "ViduAudioGenerationTask", provider="vidu")},
            "/vidu/ent/v2/timing2audio": {"post": self._operation("Audio/vidu", "viduCreateTimingToAudio", "Vidu timing to audio", "Creates a Vidu timing-to-audio task from timed cues using the configured Vidu provider account.", "ViduTimingToAudioRequest", "ViduAudioGenerationTask", provider="vidu")},
            "/kling/v1/videos/generations": {"post": self._operation("Videos/kling", "klingCreateVideoGeneration", "Kling video generation", "Creates a Kling-compatible video generation using the configured Kling provider account.", "KlingVideoGenerationRequest", "KlingVideoGenerationTask", provider="kling")},
            "/kling/v1/videos/generations/{task_id}": {"get": self._operation("Videos/kling", "klingRetrieveVideoGeneration", "Kling retrieve video generation", "Retrieves a Kling-compatible video generation task using the configured Kling provider account.", None, "KlingVideoGenerationTask", parameters=[self._path_param("task_id", "Kling task identifier.")], provider="kling")},
            "/kling/v1/videos/image2video": {"post": self._operation("Videos/kling", "klingCreateImageToVideo", "Kling image to video", "Creates a Kling-compatible image-to-video generation using the configured Kling provider account.", "KlingImageToVideoRequest", "KlingVideoGenerationTask", provider="kling")},
            "/kling/v1/videos/image2video/{task_id}": {"get": self._operation("Videos/kling", "klingRetrieveImageToVideo", "Kling retrieve image-to-video generation", "Retrieves a Kling-compatible image-to-video task using the configured Kling provider account.", None, "KlingVideoGenerationTask", parameters=[self._path_param("task_id", "Kling task identifier.")], provider="kling")},
            "/kling/v1/videos/avatar": {"post": self._operation("Videos/kling", "klingCreateAvatar", "Kling create avatar video", "Creates a Kling avatar video using the configured Kling provider account.", "KlingAvatarCreateRequest", "KlingVideoGenerationTask", provider="kling")},
            "/kling/v1/videos/motion-control": {"post": self._operation("Videos/kling", "klingCreateMotionControl", "Kling create motion control video", "Creates a Kling motion-control video using the configured Kling provider account.", "KlingMotionControlRequest", "KlingVideoGenerationTask", provider="kling")},
            "/kling/v1/images/generations": {"post": self._operation("Images/kling", "klingCreateImageGeneration", "Kling image generation", "Creates a Kling-compatible image generation using the configured Kling provider account.", "KlingImageGenerationRequest", "KlingImageGenerationTask", provider="kling")},
            "/kling/v1/tasks/{task_id}": {"get": self._operation("Images/kling", "klingRetrieveImageGeneration", "Kling retrieve image generation task", "Retrieves a Kling-compatible image generation task using the configured Kling provider account.", None, "KlingImageGenerationTask", parameters=[self._path_param("task_id", "Kling task identifier.")], provider="kling")},
            "/vidu/ent/v2/text2video": {"post": self._operation("Videos/vidu", "viduCreateTextToVideo", "Vidu text to video", "Creates a Vidu text-to-video task using the configured Vidu provider account.", "ViduTextToVideoRequest", "ViduVideoGenerationTask", provider="vidu")},
            "/vidu/ent/v2/img2video": {"post": self._operation("Videos/vidu", "viduCreateImageToVideo", "Vidu image to video", "Creates a Vidu image-to-video task using the configured Vidu provider account.", "ViduImageToVideoRequest", "ViduVideoGenerationTask", provider="vidu")},
            "/vidu/ent/v2/reference2video": {"post": self._operation("Videos/vidu", "viduCreateReferenceToVideo", "Vidu reference to video", "Creates a Vidu reference-to-video task using the configured Vidu provider account.", "ViduReferenceToVideoRequest", "ViduVideoGenerationTask", provider="vidu")},
            "/vidu/ent/v2/start-end2video": {"post": self._operation("Videos/vidu", "viduCreateStartEndToVideo", "Vidu start-end to video", "Creates a Vidu start-end-frame video task using the configured Vidu provider account.", "ViduStartEndToVideoRequest", "ViduVideoGenerationTask", provider="vidu")},
            "/vidu/ent/v2/reference2image": {"post": self._operation("Images/vidu", "viduCreateReferenceToImage", "Vidu reference to image", "Creates Vidu reference-to-image outputs using the configured Vidu provider account.", "ViduReferenceToImageRequest", "ViduImageGenerationTask", provider="vidu")},
            "/vidu/ent/v2/tasks/{task_id}/creations": {"get": self._operation("Videos/vidu", "viduGetTaskCreations", "Vidu get task creations", "Retrieves Vidu task creations using the configured Vidu provider account.", None, "ViduTaskCreationsResponse", parameters=[self._path_param("task_id", "Vidu task identifier.")], provider="vidu")},
            "/vidu/ent/v2/template": {"post": self._operation("Videos/vidu", "viduCreateTemplate", "Vidu create template video", "Creates a Vidu template video using the configured Vidu provider account.", "ViduTemplateRequest", "ViduTemplateTask", provider="vidu")},
            "/typesafe/v1/systemone": {"post": self._operation("Chat/typesafe", "typesafeCreateSystemOneDecision", "TypeSafe AI System One decision", "Evaluates typed questions against one state through the TypeSafe AI System One endpoint using the configured TypeSafe AI provider account.", "TypeSafeSystemOneRequest", "TypeSafeSystemOneResponse", provider="typesafe")},
            "/alibaba/api/v1/services/aigc/text2image/image-synthesis": {"post": self._operation("Images/alibaba", "alibabaCreateImageGeneration", "Alibaba Wanx image generation", "Creates a DashScope Wanx text-to-image task using the configured Alibaba provider account.", "AlibabaImageGenerationRequest", "AlibabaImageGenerationResponse", provider="alibaba")},
            "/alibaba/api/v1/services/audio/tts/SpeechSynthesizer": {"post": self._operation("Audio/alibaba", "alibabaCreateSpeech", "Alibaba Qwen TTS speech synthesis", "Synthesizes speech from text through the DashScope Qwen-Audio-TTS / CosyVoice surface using the configured Alibaba provider account.", "AlibabaSpeechRequest", "AlibabaSpeechResponse", provider="alibaba")},
            "/alibaba/api/v1/services/aigc/video-generation/video-synthesis": {"post": self._operation("Videos/alibaba", "alibabaCreateVideoGeneration", "Alibaba Wan and HappyWan video generation", "Creates a DashScope Wan text-to-video, image-to-video, or reference-to-video task, or a HappyWan text/image/reference-to-video, video-edit, or video-extension task, using the configured Alibaba provider account.", "AlibabaVideoGenerationRequest", "AlibabaVideoGenerationResponse", provider="alibaba")},
            "/alibaba/api/v1/tasks/{task_id}": {"get": self._operation("Videos/alibaba", "alibabaRetrieveVideoGenerationTask", "Alibaba Wan retrieve video generation task", "Retrieves a DashScope Wan video generation task and its status using the configured Alibaba provider account.", None, "AlibabaVideoGenerationTask", parameters=[self._path_param("task_id", "DashScope asynchronous task identifier.")], provider="alibaba")},
            "/black_forest_labs/v1/flux-{model}": {"post": self._operation("Images/black_forest_labs", "blackForestLabsCreateImage", "Black Forest Labs FLUX image generation", "Creates a FLUX image through the Black Forest Labs FLUX API using the configured Black Forest Labs provider account.", "BlackForestLabsImageGenerationRequest", "BlackForestLabsImageGenerationTask", parameters=[self._path_param("model", "FLUX model suffix, exactly as it appears after flux- in the vendor's path: pro-1.1, 2-pro, 2-flex, 3-image, or 3-image-klein. The request path becomes /v1/flux-{model}, matching the vendor's per-model endpoint.")], provider="black_forest_labs")},
            "/black_forest_labs/v1/flux-3-video": {"post": self._operation("Videos/black_forest_labs", "blackForestLabsCreateVideo", "Black Forest Labs FLUX 3 video generation", "Creates a FLUX 3 video generation through the Black Forest Labs API using the configured Black Forest Labs provider account. The vendor answers an asynchronous record with a polling_url; poll it through GET /black_forest_labs/v1/get_result.", "BlackForestLabsVideoGenerationRequest", "BlackForestLabsVideoGenerationTask", provider="black_forest_labs")},
            "/black_forest_labs/v1/get_result": {"get": self._operation("Images/black_forest_labs", "blackForestLabsRetrieveImageTask", "Black Forest Labs retrieve generation result", "Retrieves a FLUX image or video generation result by polling id using the configured Black Forest Labs provider account.", None, "BlackForestLabsImageGenerationTask", parameters=[self._query_param("id", "Generation id returned by the FLUX submit call.")], provider="black_forest_labs")},
            "/bytedance/api/v3/images/generations": {"post": self._operation("Images/bytedance", "bytedanceCreateImageGeneration", "ByteDance Seedream image generation", "Creates a ByteDance Ark Seedream image generation through the official `/api/v3/images/generations` contract using the configured ByteDance provider account.", "BytedanceImageGenerationRequest", "BytedanceImageGenerationResponse", provider="bytedance")},
            "/bytedance/api/v3/tts/unidirectional": {"post": self._operation("Audio/bytedance", "bytedanceCreateSpeech", "ByteDance Seed TTS speech synthesis", "Synthesizes speech through ByteDance Seed TTS 2.0 on the openspeech surface. The vendor requires the `X-Api-Resource-Id` and `X-Api-Request-Id` headers and streams audio frames.", "BytedanceSpeechRequest", "BytedanceSpeechChunk", parameters=[self._header_param("X-Api-Resource-Id", "Seed TTS resource id; the vendor rejects the call without it.", {"type": "string", "enum": ["seed-tts-2.0"], "default": "seed-tts-2.0"}), self._header_param("X-Api-Request-Id", "Vendor-required UUID identifying the request.", {"type": "string", "format": "uuid"})], provider="bytedance")},
            "/bytedance/api/v3/contents/generations/tasks": {"post": self._operation("Videos/bytedance", "bytedanceCreateVideoGeneration", "ByteDance Seedance video generation", "Creates a ByteDance Ark Seedance video generation task through the official `/api/v3/contents/generations/tasks` contract using the configured ByteDance provider account.", "BytedanceVideoGenerationRequest", "BytedanceVideoGenerationTask", provider="bytedance")},
            "/bytedance/api/v3/contents/generations/tasks/{task_id}": {"get": self._operation("Videos/bytedance", "bytedanceRetrieveVideoGeneration", "ByteDance retrieve video generation task", "Retrieves a ByteDance Ark Seedance video generation task through the official `/api/v3/contents/generations/tasks/{task_id}` contract using the configured ByteDance provider account.", None, "BytedanceVideoGenerationTask", parameters=[self._path_param("task_id", "ByteDance content generation task identifier.")], provider="bytedance")},
            "/jimeng/v1/videos/generations": {"post": self._operation("Videos/jimeng", "jimengCreateVideoGeneration", "Jimeng video generation", "Creates a Jimeng video generation task using the configured Jimeng provider account.", "JimengVideoGenerationRequest", "JimengVideoGenerationTask", provider="jimeng")},
            "/jimeng/v1/tasks/{task_id}": {"get": self._operation("Videos/jimeng", "jimengRetrieveVideoGeneration", "Jimeng retrieve video generation task", "Retrieves a Jimeng video generation task using the configured Jimeng provider account.", None, "JimengVideoGenerationTask", parameters=[self._path_param("task_id", "Jimeng task identifier.")], provider="jimeng")},
            "/luma_ai/dream-machine/v1/generations": {"post": self._operation("Videos/luma_ai", "lumaCreateVideoGeneration", "Luma Dream Machine video generation", "Creates a Luma Dream Machine video generation using the configured Luma provider account.", "LumaVideoGenerationRequest", "LumaVideoGenerationTask", provider="luma_ai")},
            "/luma_ai/dream-machine/v1/generations/{generation_id}": {"get": self._operation("Videos/luma_ai", "lumaRetrieveVideoGeneration", "Luma retrieve video generation", "Retrieves a Luma Dream Machine generation and its assets using the configured Luma provider account.", None, "LumaVideoGenerationTask", parameters=[self._path_param("generation_id", "Luma generation identifier.")], provider="luma_ai")},
            "/pixverse/openapi/v2/video/text/generate": {"post": self._operation("Videos/pixverse", "pixverseCreateVideoGeneration", "PixVerse text to video generation", "Creates a PixVerse text-to-video generation using the configured PixVerse provider account.", "PixverseVideoGenerationRequest", "PixverseVideoGenerationResponse", provider="pixverse")},
            "/pixverse/openapi/v2/video/result/{video_id}": {"get": self._operation("Videos/pixverse", "pixverseRetrieveVideoGeneration", "PixVerse retrieve video generation", "Retrieves a PixVerse video generation result using the configured PixVerse provider account.", None, "PixverseVideoGenerationTask", parameters=[self._path_param("video_id", "PixVerse video generation identifier.")], provider="pixverse")},
            "/runway/v1/text_to_image": {"post": self._operation("Images/runway", "runwayCreateImage", "Runway image generation", "Creates a Runway text-to-image task using the configured Runway provider account.", "RunwayTextToImageRequest", "RunwayTaskAccepted", provider="runway")},
            "/runway/v1/text_to_video": {"post": self._operation("Videos/runway", "runwayCreateTextToVideo", "Runway text to video", "Creates a Runway text-to-video task using the configured Runway provider account.", "RunwayTextToVideoRequest", "RunwayTaskAccepted", provider="runway")},
            "/runway/v1/image_to_video": {"post": self._operation("Videos/runway", "runwayCreateImageToVideo", "Runway image to video", "Creates a Runway image-to-video task from a first frame using the configured Runway provider account.", "RunwayImageToVideoRequest", "RunwayTaskAccepted", provider="runway")},
            "/runway/v1/tasks/{task_id}": {"get": self._operation("Images/runway", "runwayRetrieveImageTask", "Runway retrieve task", "Retrieves a Runway image or video generation task and its outputs using the configured Runway provider account.", None, "RunwayTask", parameters=[self._path_param("task_id", "Runway task identifier.")], provider="runway")},
            "/stability_ai/v2beta/stable-image/generate/{mode}": {"post": self._operation("Images/stability_ai", "stabilityAiCreateImage", "Stability AI image generation", "Creates a Stable Image generation through the Stability AI Stable Image API using the configured Stability AI provider account. The vendor accepts a multipart/form-data body and returns JSON when `Accept: application/json` is sent.", None, "StabilityImageGenerationResponse", parameters=[self._path_param("mode", "Stable Image mode: core, sd3, or ultra.")], provider="stability_ai", multipart_schema="StabilityImageGenerationRequest")},
            "/stability_ai/v2beta/audio/stable-audio-2/text-to-audio": {"post": self._operation("Audio/stability_ai", "stabilityAiCreateAudio", "Stability AI text-to-audio (music and sound effects)", "Generates music or a sound effect through Stability AI's Stable Audio endpoint. The vendor accepts a multipart/form-data body; the `model` field selects the variant (stable-audio-2 or stable-audio-2.5) and the response is audio bytes.", None, "BinaryResponse", provider="stability_ai", multipart_schema="StabilityAudioRequest", success_content_type="audio/mpeg")},
            "/zhipu/api/paas/v4/images/generations": {"post": self._operation("Images/zhipu", "zhipuCreateImageGeneration", "Zhipu CogView image generation", "Creates a Zhipu CogView image generation using the configured Zhipu provider account.", "ZhipuImageGenerationRequest", "ZhipuImageGenerationResponse", provider="zhipu")},
            "/zhipu/api/paas/v4/videos/generations": {"post": self._operation("Videos/zhipu", "zhipuCreateVideoGeneration", "Zhipu CogVideoX video generation", "Creates a Zhipu CogVideoX video generation task using the configured Zhipu provider account.", "ZhipuVideoGenerationRequest", "ZhipuVideoGenerationTask", provider="zhipu")},
            "/zhipu/api/paas/v4/async-result/{task_id}": {"get": self._operation("Videos/zhipu", "zhipuRetrieveVideoGeneration", "Zhipu retrieve video generation task", "Retrieves a Zhipu asynchronous video generation result using the configured Zhipu provider account.", None, "ZhipuVideoGenerationTask", parameters=[self._path_param("task_id", "Zhipu asynchronous task identifier.")], provider="zhipu")},
        }

    def _deepseek_web_tool_operation(
        self,
        operation_id: str,
        summary: str,
        description: str,
        request_schema: str,
        response_schema: str,
        *,
        surface: str,
    ) -> dict[str, Any]:
        """Operation for DeepSeek's raw-JSON web tools.

        `_operation` emits the generic gateway error set; DeepSeek documents a
        wider one for these two APIs (balance, safety policy, body-read timeout,
        body size, per-account QPS, upstream timeout), so the extra statuses are
        appended here rather than widening every other operation.

        `surface` keeps the two published error sets honest. DeepSeek answers
        `403` (safety policy) and `404` (no extractable content) only for *page*
        reads, i.e. Fetch; its Search reference documents neither, and Search
        never reads a third-party site. Publishing those two codes on Search
        would advertise retry branches that cannot happen and would describe a
        search failure as a fetch failure.
        """
        operation = self._operation(
            "Tools",
            operation_id,
            summary,
            description,
            request_schema,
            response_schema,
        )
        operation["requestBody"]["description"] = (
            f"DeepSeek-compatible JSON payload for the {operation_id} operation. "
            "Fields DeepSeek does not recognize are ignored by the upstream rather "
            "than rejected, so unknown keys are forwarded as-is."
        )
        extra_errors = {
            "402": "Insufficient account balance.",
            "408": "Timed out while reading the request body.",
            "413": "Request body exceeds the size limit.",
            "429": (
                "Account-level QPS limit exceeded (Search and Fetch are limited "
                "independently at 5 requests per second per account)."
                if surface == "search"
                else "Account-level QPS limit exceeded, or the target host's per-domain "
                "limit was reached (Search and Fetch are limited independently at 5 "
                "requests per second per account)."
            ),
            "500": "Internal server error.",
            "501": "Cloud Router-specific: the route is declared but no upstream provider account is configured.",
            "502": "Cloud Router-specific: the gateway's upstream relay failed.",
            "504": "The downstream request timed out.",
        }
        if surface == "fetch":
            extra_errors["403"] = (
                "The requested page was rejected by the target site's safety policy; "
                "retrying the same URL will not help."
            )
            extra_errors["404"] = (
                "Fetch could not extract usable content: the URL is unreachable, blocked "
                "by the site policy, answered an error, served an unsupported content type, "
                "or produced no extractable Markdown body."
            )
        else:
            # The generic gateway set carries a 404 ("resource or route target not
            # found"). It cannot occur here — the route is mounted by contract —
            # and DeepSeek documents no 404 for Search, so advertising one would
            # only invent a retry branch.
            operation["responses"].pop("404", None)
        for status, error_description in extra_errors.items():
            operation["responses"][status] = {
                "description": error_description,
                "content": {
                    "application/json": {
                        "schema": {"$ref": "#/components/schemas/OpenAiErrorEnvelope"}
                    }
                },
            }
        return operation

    def _operation(
        self,
        tag: str,
        operation_id: str,
        summary: str,
        description: str,
        request_schema: str | None,
        response_schema: str,
        parameters: list[dict[str, Any]] | None = None,
        provider: str | None = None,
        multipart_schema: str | None = None,
        binary_request: bool = False,
        success_status: str = "200",
        success_content_type: str | None = None,
        extra_success_statuses: list[tuple[str, str]] | None = None,
    ) -> dict[str, Any]:
        operation: dict[str, Any] = {
            "tags": [tag],
            "operationId": operation_id,
            "summary": summary,
            "description": description,
            "parameters": parameters or [],
            "responses": self._responses(
                response_schema,
                success_status=success_status,
                success_content_type=success_content_type,
                extra_success_statuses=extra_success_statuses,
            ),
            "security": [{"bearerAuth": []}],
        }
        request_content: dict[str, Any] = {}
        if request_schema is not None:
            request_content["application/json"] = {
                "schema": {"$ref": f"#/components/schemas/{request_schema}"},
            }
        if multipart_schema is not None:
            request_content["multipart/form-data"] = {
                "schema": {"$ref": f"#/components/schemas/{multipart_schema}"},
            }
        if binary_request:
            request_content["application/octet-stream"] = {
                "schema": {"type": "string", "format": "binary"},
            }
        if request_content:
            operation["requestBody"] = {"required": True, "content": request_content}
        return operation

    def _responses(
        self,
        success_schema: str,
        success_status: str = "200",
        success_content_type: str | None = None,
        extra_success_statuses: list[tuple[str, str]] | None = None,
    ) -> dict[str, Any]:
        success_content: dict[str, Any]
        if success_schema == "BinaryResponse":
            binary_content_type = success_content_type or "application/octet-stream"
            success_content = {binary_content_type: {"schema": {"type": "string", "format": "binary"}}}
        elif success_content_type is not None:
            success_content = {success_content_type: {"schema": {"$ref": f"#/components/schemas/{success_schema}"}}}
        else:
            success_content = {"application/json": {"schema": {"$ref": f"#/components/schemas/{success_schema}"}}}
        responses: dict[str, Any] = {
            success_status: {"description": "Successful response from Cloud Router or the selected upstream provider.", "content": success_content},
        }
        for status, description in extra_success_statuses or []:
            responses[status] = {"description": description, "content": success_content}
        responses.update({
            "400": {"description": "Invalid request.", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OpenAiErrorEnvelope"}}}},
            "401": {"description": "Authentication failed.", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OpenAiErrorEnvelope"}}}},
            "404": {"description": "Resource or route target not found.", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OpenAiErrorEnvelope"}}}},
            "501": {"description": "Route is declared but no upstream provider account is configured.", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OpenAiErrorEnvelope"}}}},
            "502": {"description": "Upstream provider relay failed.", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OpenAiErrorEnvelope"}}}},
        })
        return responses

    def _header_param(
        self,
        name: str,
        description: str,
        schema: dict[str, Any] | None = None,
        *,
        required: bool = True,
    ) -> dict[str, Any]:
        return {
            "name": name,
            "in": "header",
            "required": required,
            "description": description,
            "schema": schema or {"type": "string"},
        }

    def _apply_vendor_required_headers(self, paths: dict[str, Any]) -> dict[str, Any]:
        """Declare the request headers a vendor rejects a call without.

        The relay forwards every non-hop-by-hop header verbatim
        (`should_forward_provider_request_header` only strips auth, host,
        content-length, cookie, compression and forwarded-* headers), so a header
        the vendor requires is only missing when the *contract* fails to declare
        it: a generated SDK then has no way to send it, and the call is rejected
        upstream even though routing, billing and the path are all correct.

        Every parameter below is copied from the vendor's own specification:
        - Anthropic rejects a Messages request without `anthropic-version`.
        - Runway rejects every call without `X-Runway-Version` (the spec pins it
          with a `const`).
        - Stability AI returns image bytes unless `Accept: application/json` is
          sent, and the published response schema is the JSON form.
        - DashScope rejects the image and video synthesis endpoints unless
          `X-DashScope-Async: enable` is sent; only asynchronous HTTP is served.
        """

        def declare(prefix: str, parameter: dict[str, Any]) -> None:
            for route_path, path_item in paths.items():
                for operation in path_item.values():
                    if not isinstance(operation, dict) or "operationId" not in operation:
                        continue
                    legacy_path = operation.get("x-sdkwork-legacy-contract-path", route_path)
                    if not (
                        route_path.startswith(prefix) or legacy_path.startswith(prefix)
                    ):
                        continue
                    parameters = operation.setdefault("parameters", [])
                    if not any(
                        existing.get("in") == "header" and existing.get("name") == parameter["name"]
                        for existing in parameters
                    ):
                        parameters.append(dict(parameter))

        def declare_paths(route_paths: set[str], parameter: dict[str, Any]) -> None:
            for route_path, path_item in paths.items():
                for operation in path_item.values():
                    if not isinstance(operation, dict) or "operationId" not in operation:
                        continue
                    legacy_path = operation.get("x-sdkwork-legacy-contract-path", route_path)
                    if route_path not in route_paths and legacy_path not in route_paths:
                        continue
                    parameters = operation.setdefault("parameters", [])
                    if not any(
                        existing.get("in") == "header" and existing.get("name") == parameter["name"]
                        for existing in parameters
                    ):
                        parameters.append(dict(parameter))

        declare(
            "/anthropic/",
            self._header_param(
                "anthropic-version",
                "Anthropic API version. The vendor rejects a Messages request without this header.",
                {"type": "string", "default": "2023-06-01"},
            ),
        )
        declare(
            "/runway/",
            self._header_param(
                "X-Runway-Version",
                "Runway API version. The vendor requires this header on every request and rejects the call without it.",
                {"type": "string", "enum": ["2024-11-06"], "default": "2024-11-06"},
            ),
        )
        declare_paths(
            {"/stability_ai/v2beta/stable-image/generate/{mode}"},
            self._header_param(
                "Accept",
                "Stability AI returns image bytes by default; this gateway publishes the JSON form of the response, so the call must request it.",
                {"type": "string", "enum": ["application/json"], "default": "application/json"},
            ),
        )
        declare_paths(
            {
                "/alibaba/api/v1/services/aigc/text2image/image-synthesis",
                "/alibaba/api/v1/services/aigc/video-generation/video-synthesis",
            },
            self._header_param(
                "X-DashScope-Async",
                "DashScope accepts only asynchronous HTTP calls on this endpoint; the vendor rejects the request without `enable`.",
                {"type": "string", "enum": ["enable"], "default": "enable"},
            ),
        )
        declare_paths(
            {
                "/pixverse/openapi/v2/video/text/generate",
                "/pixverse/openapi/v2/video/result/{video_id}",
            },
            self._header_param(
                "Ai-trace-id",
                "PixVerse requires a unique UUID trace id on every request; the relay forwards it verbatim.",
                {"type": "string", "format": "uuid"},
            ),
        )
        paths.update(self._recharge_paths())
        return paths

    def _recharge_paths(self) -> dict[str, Any]:
        """SDKWork-owned relay recharge operations (API key bearer auth).

        A Cloud Router relay exposes these paths so that another Cloud Router
        deployment (or any API-key caller) can read its recharge balance and
        catalog and create recharge orders. They carry the standard
        `SdkWorkApiResponse` envelope instead of a vendor wire protocol.
        """
        return {
            "/v1/recharge/balance": {
                "get": self._recharge_operation(
                    "rechargeRetrieveBalance",
                    "Relay recharge balance",
                    "Returns the calling API key owner's recharge balance on this relay.",
                    "OpenAiRechargeBalanceEnvelope",
                )
            },
            "/v1/recharge/options": {
                "get": self._recharge_operation(
                    "rechargeListOptions",
                    "Relay recharge options",
                    "Returns the recharge package catalog and custom-amount bounds for the calling API key owner.",
                    "OpenAiRechargeOptionsEnvelope",
                )
            },
            "/v1/recharge/orders": {
                "post": self._recharge_operation(
                    "rechargeCreateOrder",
                    "Create a relay recharge order",
                    "Creates a recharge order for the calling API key owner and returns the cashier link and QR payload.",
                    "OpenAiRechargeOrderEnvelope",
                    request_schema="OpenAiRechargeOrderCreateRequest",
                    success_status="201",
                )
            },
            "/v1/recharge/orders/{order_id}": {
                "get": self._recharge_operation(
                    "rechargeRetrieveOrder",
                    "Retrieve a relay recharge order",
                    "Returns the current status of one recharge order owned by the calling API key.",
                    "OpenAiRechargeOrderEnvelope",
                    parameters=[self._path_param("order_id", "Recharge order identifier returned by the create call.")],
                )
            },
            "/v1/recharge/coupons/redeem": {
                "post": self._recharge_operation(
                    "rechargeRedeemCoupon",
                    "Redeem a relay coupon code",
                    "Redeems a coupon code for the calling API key owner and returns the delivered benefit.",
                    "OpenAiRechargeCouponRedemptionEnvelope",
                    request_schema="OpenAiRechargeCouponRedeemRequest",
                    success_status="201",
                )
            },
            "/v1/recharge/subscriptions/plans": {
                "get": self._recharge_operation(
                    "rechargeListSubscriptionPlans",
                    "List relay subscription plans",
                    "Returns the purchasable subscription packages for the calling API key owner.",
                    "OpenAiRechargeSubscriptionPlanListEnvelope",
                )
            },
            "/v1/recharge/subscriptions/orders": {
                "post": self._recharge_operation(
                    "rechargeCreateSubscriptionOrder",
                    "Create a relay subscription order",
                    "Creates a subscription purchase order for the calling API key owner and returns the cashier link and QR payload.",
                    "OpenAiRechargeSubscriptionOrderEnvelope",
                    request_schema="OpenAiRechargeSubscriptionOrderCreateRequest",
                    success_status="201",
                )
            },
            "/v1/recharge/subscriptions/orders/{order_id}": {
                "get": self._recharge_operation(
                    "rechargeRetrieveSubscriptionOrder",
                    "Retrieve a relay subscription order",
                    "Returns the current status of one subscription order owned by the calling API key.",
                    "OpenAiRechargeSubscriptionOrderEnvelope",
                    parameters=[self._path_param("order_id", "Subscription order identifier returned by the create call.")],
                )
            },
        }

    def _recharge_operation(
        self,
        operation_id: str,
        summary: str,
        description: str,
        response_schema: str,
        request_schema: str | None = None,
        parameters: list[dict[str, Any]] | None = None,
        success_status: str = "200",
    ) -> dict[str, Any]:
        # Every published operation documents the same gateway error set, so the
        # ProblemDetail statuses mirror `common_errors` in `_apply_vendor_error_protocols`
        # plus the operation-level 501. A recharge operation missing them would be
        # the only published surface whose documented failure contract is thinner
        # than the vendor faces sitting next to it on the same `/v1` ingress, and
        # `test_every_operation_has_complete_documentation_metadata` fails the build
        # on exactly that divergence.
        problem_response = {
            "description": "Recharge request failed; the body is an RFC 7807 problem detail.",
            "content": {
                "application/problem+json": {
                    "schema": {"$ref": "#/components/schemas/ProblemDetail"},
                }
            },
        }
        operation: dict[str, Any] = {
            "tags": ["Recharge"],
            "operationId": operation_id,
            "summary": summary,
            "description": description,
            "parameters": parameters or [],
            "responses": {
                success_status: {
                    "description": "Recharge response.",
                    "content": {
                        "application/json": {
                            "schema": {"$ref": f"#/components/schemas/{response_schema}"},
                        }
                    },
                },
                "400": problem_response,
                "401": problem_response,
                "402": problem_response,
                "403": problem_response,
                "404": problem_response,
                "408": problem_response,
                "409": problem_response,
                "413": problem_response,
                "422": problem_response,
                "429": problem_response,
                "500": problem_response,
                "501": problem_response,
                "502": problem_response,
                "503": problem_response,
                "504": problem_response,
            },
            "security": [{"bearerAuth": []}],
        }
        if request_schema is not None:
            operation["requestBody"] = {
                "required": True,
                "content": {
                    "application/json": {
                        "schema": {"$ref": f"#/components/schemas/{request_schema}"},
                    }
                },
            }
        return operation

    def _recharge_schemas(self) -> dict[str, Any]:
        """Schemas for the SDKWork-owned relay recharge surface."""
        return {
            "ProblemDetail": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "status", "title", "detail", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "description": "Numeric SDKWork platform error code."},
                    "status": {"type": "integer", "format": "int32", "description": "HTTP status code."},
                    "title": {"type": "string", "description": "Short human-readable problem title."},
                    "detail": {"type": "string", "description": "Human-readable problem detail."},
                    "traceId": {"type": "string", "description": "Server trace identifier for support and logs."},
                    "i18nKey": {"type": "string", "nullable": True, "description": "Optional localization key for the problem."},
                },
            },
            "OpenAiRechargeBalance": {
                "type": "object",
                "additionalProperties": False,
                "required": ["amount", "frozen", "unit", "currencyCode", "checkedAt"],
                "properties": {
                    "amount": {"type": "string", "description": "Available balance as a decimal string in `unit`."},
                    "frozen": {"type": "string", "description": "Frozen (held) balance as a decimal string in `unit`."},
                    "unit": {"type": "string", "description": "Balance asset unit label, for example TOKEN_BANK."},
                    "currencyCode": {"type": "string", "nullable": True, "description": "ISO-4217 presentation currency when known."},
                    "checkedAt": {"type": "string", "format": "date-time", "description": "Time the snapshot was produced (RFC 3339)."},
                },
            },
            "OpenAiRechargeBalanceEnvelope": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "data", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "enum": [0], "description": "SDKWork success code; always 0."},
                    "data": {"$ref": "#/components/schemas/OpenAiRechargeBalance"},
                    "traceId": {"type": "string", "description": "Server trace identifier."},
                },
            },
            "OpenAiRechargeOption": {
                "type": "object",
                "additionalProperties": False,
                "required": ["packageId", "label", "points", "bonusPoints", "grantAmount", "priceAmount", "currencyCode", "recommended"],
                "properties": {
                    "packageId": {"type": "string", "description": "Relay-owned package identifier."},
                    "label": {"type": "string", "description": "Display label for the package."},
                    "points": {"type": "integer", "format": "int32", "minimum": 0, "description": "Base points granted by the package."},
                    "bonusPoints": {"type": "integer", "format": "int32", "minimum": 0, "description": "Extra points granted on top of `points`."},
                    "grantAmount": {"type": "integer", "format": "int32", "minimum": 0, "description": "Total points granted once paid."},
                    "priceAmount": {"type": "string", "description": "Price in major units as a decimal string."},
                    "currencyCode": {"type": "string", "description": "ISO-4217 currency code of `priceAmount`."},
                    "recommended": {"type": "boolean", "description": "Whether the relay recommends this package."},
                },
            },
            "OpenAiRechargeOptions": {
                "type": "object",
                "additionalProperties": False,
                "required": ["items", "currencyCode", "pointsUnit", "customAmountSupported", "agreement"],
                "properties": {
                    "items": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiRechargeOption"}, "description": "Fixed recharge packages in relay display order."},
                    "currencyCode": {"type": "string", "description": "Currency shared by `items`."},
                    "pointsUnit": {"type": "string", "description": "Points asset label used by the relay."},
                    "customAmountSupported": {"type": "boolean", "description": "Whether the relay accepts an arbitrary amount."},
                    "minAmount": {"type": "string", "nullable": True, "description": "Lowest accepted custom amount in major units."},
                    "maxAmount": {"type": "string", "nullable": True, "description": "Highest accepted custom amount in major units."},
                    "agreement": {"type": "string", "description": "Agreement copy the caller must accept before paying."},
                },
            },
            "OpenAiRechargeOptionsEnvelope": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "data", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "enum": [0], "description": "SDKWork success code; always 0."},
                    "data": {"$ref": "#/components/schemas/OpenAiRechargeOptions"},
                    "traceId": {"type": "string", "description": "Server trace identifier."},
                },
            },
            "OpenAiRechargeOrderCreateRequest": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "packageId": {"type": "string", "nullable": True, "description": "Fixed package id; mutually exclusive with `amount`."},
                    "amount": {"type": "string", "nullable": True, "description": "Custom amount in major units; mutually exclusive with `packageId`."},
                    "paymentMethod": {"type": "string", "nullable": True, "description": "Relay payment method key; omit to let the relay choose its default."},
                    "idempotencyKey": {"type": "string", "nullable": True, "description": "Caller-side idempotency key scoped to the API key owner."},
                },
            },
            "OpenAiRechargeOrder": {
                "type": "object",
                "additionalProperties": False,
                "required": ["orderId", "orderNo", "outTradeNo", "amount", "currencyCode", "points", "status", "nextAction", "cashierUrl", "qrCodePayload", "expiresAt", "paidAt", "createdAt"],
                "properties": {
                    "orderId": {"type": "string", "description": "Relay order identifier."},
                    "orderNo": {"type": "string", "description": "Relay order number."},
                    "outTradeNo": {"type": "string", "description": "Out-trade number used for payment reconciliation."},
                    "amount": {"type": "string", "description": "Payable amount in major units as a decimal string."},
                    "currencyCode": {"type": "string", "description": "ISO-4217 currency code of `amount`."},
                    "points": {"type": "integer", "format": "int32", "minimum": 0, "description": "Points granted once paid."},
                    "status": {"type": "string", "description": "Order status (`pending`, `paid`, `failed`, `cancelled`)."},
                    "nextAction": {"type": "string", "description": "Next action to render (`scan_qr`, `redirect`, `none`)."},
                    "cashierUrl": {"type": "string", "description": "Cashier deep link when the relay produced one."},
                    "qrCodePayload": {"type": "string", "description": "QR payload when the relay produced one."},
                    "expiresAt": {"type": "string", "format": "date-time", "description": "Payment expiry (RFC 3339)."},
                    "paidAt": {"type": "string", "format": "date-time", "nullable": True, "description": "Payment time (RFC 3339); null while unpaid."},
                    "createdAt": {"type": "string", "format": "date-time", "description": "Order creation time (RFC 3339)."},
                },
            },
            "OpenAiRechargeOrderEnvelope": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "data", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "enum": [0], "description": "SDKWork success code; always 0."},
                    "data": {"$ref": "#/components/schemas/OpenAiRechargeOrder"},
                    "traceId": {"type": "string", "description": "Server trace identifier."},
                },
            },
            "OpenAiRechargeCouponRedeemRequest": {
                "type": "object",
                "additionalProperties": False,
                "required": ["couponCode"],
                "properties": {
                    "couponCode": {"type": "string", "description": "Coupon redemption code."},
                    "cityCode": {"type": "string", "nullable": True, "description": "Current city code for city-restricted wallet coupons."},
                    "idempotencyKey": {"type": "string", "nullable": True, "description": "Caller-side idempotency key scoped to the API key owner."},
                },
            },
            "OpenAiRechargeCouponBenefit": {
                "type": "object",
                "additionalProperties": False,
                "required": ["kind"],
                "properties": {
                    "kind": {"type": "string", "enum": ["token_bank_credit", "points_credit", "cash_credit", "subscription"], "description": "Benefit kind delivered by the coupon."},
                    "targetAsset": {"type": "string", "nullable": True, "description": "Target asset for an account-value benefit."},
                    "grantAmount": {"type": "string", "nullable": True, "description": "Token Bank or cash grant amount."},
                    "grantPoints": {"type": "string", "nullable": True, "description": "Membership points granted."},
                    "currencyCode": {"type": "string", "nullable": True, "description": "Currency code of a cash grant."},
                    "productId": {"type": "string", "nullable": True, "description": "Subscription product id."},
                    "skuId": {"type": "string", "nullable": True, "description": "Subscription SKU id."},
                    "packageId": {"type": "string", "nullable": True, "description": "Membership package id."},
                    "period": {"type": "string", "nullable": True, "description": "Subscription billing period."},
                    "durationDays": {"type": "string", "nullable": True, "description": "Subscription duration in days."},
                    "dailyQuota": {"type": "string", "nullable": True, "description": "Subscription daily quota."},
                    "totalQuota": {"type": "string", "nullable": True, "description": "Subscription total quota."},
                    "subscriptionId": {"type": "string", "nullable": True, "description": "Created membership subscription id."},
                    "startsAt": {"type": "string", "format": "date-time", "nullable": True, "description": "Subscription start time (RFC 3339)."},
                    "expiresAt": {"type": "string", "format": "date-time", "nullable": True, "description": "Subscription expiry time (RFC 3339)."},
                },
            },
            "OpenAiRechargeCouponRedemption": {
                "type": "object",
                "additionalProperties": False,
                "required": ["orderId", "orderNo", "status", "replayed", "benefit"],
                "properties": {
                    "orderId": {"type": "string", "description": "Relay coupon-redemption order identifier."},
                    "orderNo": {"type": "string", "description": "Relay coupon-redemption order number."},
                    "status": {"type": "string", "description": "Fulfillment status of the coupon redemption."},
                    "replayed": {"type": "boolean", "description": "Whether the idempotency key replayed an existing order."},
                    "benefit": {"$ref": "#/components/schemas/OpenAiRechargeCouponBenefit"},
                },
            },
            "OpenAiRechargeCouponRedemptionEnvelope": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "data", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "enum": [0], "description": "SDKWork success code; always 0."},
                    "data": {"$ref": "#/components/schemas/OpenAiRechargeCouponRedemption"},
                    "traceId": {"type": "string", "description": "Server trace identifier."},
                },
            },
            "OpenAiRechargeSubscriptionPlan": {
                "type": "object",
                "additionalProperties": False,
                "required": ["packageId", "packageGroupId", "planId", "name", "description", "planName", "planRank", "priceAmount", "originalPriceAmount", "currencyCode", "durationDays", "points", "giftQuotaPoints", "recurrenceCycle", "recommended", "tags"],
                "properties": {
                    "packageId": {"type": "string", "description": "Relay subscription package identifier."},
                    "packageGroupId": {"type": "string", "description": "Catalog package group identifier."},
                    "planId": {"type": "string", "description": "Catalog plan identifier."},
                    "name": {"type": "string", "description": "Package display name."},
                    "description": {"type": "string", "nullable": True, "description": "Package description."},
                    "planName": {"type": "string", "nullable": True, "description": "Plan tier display name."},
                    "planRank": {"type": "string", "description": "Plan rank as a decimal string."},
                    "priceAmount": {"type": "string", "description": "Price in major units as a decimal string."},
                    "originalPriceAmount": {"type": "string", "nullable": True, "description": "Original price in major units as a decimal string."},
                    "currencyCode": {"type": "string", "description": "ISO-4217 currency code of the price."},
                    "durationDays": {"type": "string", "description": "Billing duration in days."},
                    "points": {"type": "string", "description": "Membership points included with the package."},
                    "giftQuotaPoints": {"type": "string", "description": "Gifted platform AI quota points."},
                    "recurrenceCycle": {"type": "string", "nullable": True, "description": "Billing recurrence cycle."},
                    "recommended": {"type": "boolean", "description": "Whether the package is recommended."},
                    "tags": {"type": "array", "items": {"type": "string"}, "description": "Free-form catalog tags."},
                },
            },
            "OpenAiRechargeSubscriptionPlanList": {
                "type": "object",
                "additionalProperties": False,
                "required": ["items"],
                "properties": {
                    "items": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiRechargeSubscriptionPlan"}, "description": "Purchasable subscription packages in relay display order."},
                },
            },
            "OpenAiRechargeSubscriptionPlanListEnvelope": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "data", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "enum": [0], "description": "SDKWork success code; always 0."},
                    "data": {"$ref": "#/components/schemas/OpenAiRechargeSubscriptionPlanList"},
                    "traceId": {"type": "string", "description": "Server trace identifier."},
                },
            },
            "OpenAiRechargeSubscriptionOrderCreateRequest": {
                "type": "object",
                "additionalProperties": False,
                "required": ["packageId"],
                "properties": {
                    "packageId": {"type": "string", "description": "Relay subscription package identifier."},
                    "action": {"type": "string", "nullable": True, "description": "Membership action (`purchase`, `renew`, `upgrade`, or `add_seats`); defaults to `purchase`."},
                    "quantity": {"type": "string", "nullable": True, "description": "Seat quantity as a decimal string; defaults to 1."},
                    "paymentMethod": {"type": "string", "nullable": True, "description": "Relay payment method key; omit to let the relay choose its default."},
                    "paymentProduct": {"type": "string", "nullable": True, "description": "Relay payment product; defaults to `mobile_cashier_h5`."},
                    "idempotencyKey": {"type": "string", "nullable": True, "description": "Caller-side idempotency key scoped to the API key owner."},
                },
            },
            "OpenAiRechargeSubscriptionOrder": {
                "type": "object",
                "additionalProperties": False,
                "required": ["orderId", "orderNo", "outTradeNo", "action", "packageId", "packageName", "amount", "currencyCode", "durationDays", "quantity", "status", "nextAction", "cashierUrl", "qrCodePayload", "expiresAt", "paidAt", "createdAt"],
                "properties": {
                    "orderId": {"type": "string", "description": "Relay subscription order identifier."},
                    "orderNo": {"type": "string", "description": "Relay subscription order number."},
                    "outTradeNo": {"type": "string", "description": "Out-trade number used for payment reconciliation."},
                    "action": {"type": "string", "description": "Membership action submitted for the order."},
                    "packageId": {"type": "string", "description": "Purchased package identifier."},
                    "packageName": {"type": "string", "description": "Purchased package display name."},
                    "amount": {"type": "string", "description": "Payable amount in major units as a decimal string."},
                    "currencyCode": {"type": "string", "description": "ISO-4217 currency code of `amount`."},
                    "durationDays": {"type": "string", "description": "Billing duration in days."},
                    "quantity": {"type": "string", "description": "Seat quantity."},
                    "status": {"type": "string", "description": "Order status (`pending`, `paid`, `failed`, `cancelled`)."},
                    "nextAction": {"type": "string", "description": "Next action to render (`scan_qr`, `cashier`, `redirect`, `none`)."},
                    "cashierUrl": {"type": "string", "description": "Cashier deep link when the relay produced one."},
                    "qrCodePayload": {"type": "string", "description": "QR payload when the relay produced one."},
                    "expiresAt": {"type": "string", "format": "date-time", "description": "Payment expiry (RFC 3339)."},
                    "paidAt": {"type": "string", "format": "date-time", "nullable": True, "description": "Payment time (RFC 3339); null while unpaid."},
                    "createdAt": {"type": "string", "format": "date-time", "description": "Order creation time (RFC 3339)."},
                },
            },
            "OpenAiRechargeSubscriptionOrderEnvelope": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "data", "traceId"],
                "properties": {
                    "code": {"type": "integer", "format": "int32", "enum": [0], "description": "SDKWork success code; always 0."},
                    "data": {"$ref": "#/components/schemas/OpenAiRechargeSubscriptionOrder"},
                    "traceId": {"type": "string", "description": "Server trace identifier."},
                },
            },
        }

    def _path_param(self, name: str, description: str) -> dict[str, Any]:
        return {"name": name, "in": "path", "required": True, "description": description, "schema": {"type": "string"}}

    def _query_param(
        self,
        name: str,
        description: str,
        schema: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        return {
            "name": name,
            "in": "query",
            "required": False,
            "description": description,
            "schema": schema or {"type": "string"},
        }

    def _list_pagination_params(self) -> list[dict[str, Any]]:
        return [
            self._query_param("limit", "Maximum number of objects to return.", {"type": "integer", "minimum": 1, "maximum": 100}),
            self._query_param("order", "Sort order by creation time.", {"type": "string", "enum": ["asc", "desc"]}),
            self._query_param("after", "Cursor for pagination after an object identifier."),
            self._query_param("before", "Cursor for pagination before an object identifier."),
        ]

    def _google_list_query_params(self) -> list[dict[str, Any]]:
        return [
            self._query_param("pageSize", "Maximum number of Google resources to return.", {"type": "integer", "minimum": 1, "maximum": 100}),
            self._query_param("pageToken", "Google pagination token returned by a previous list response."),
        ]

    def _anthropic_list_query_params(self) -> list[dict[str, Any]]:
        return [
            self._query_param("before_id", "Anthropic cursor for results before an object identifier."),
            self._query_param("after_id", "Anthropic cursor for results after an object identifier."),
            self._query_param("limit", "Maximum number of Anthropic objects to return.", {"type": "integer", "minimum": 1, "maximum": 100}),
        ]

    def _include_query_param(self) -> dict[str, Any]:
        return self._query_param(
            "include[]",
            "Additional response fields to include, passed through to the selected upstream.",
            {"type": "array", "items": {"type": "string"}},
        )

    def _components(self) -> dict[str, Any]:
        return {
            "securitySchemes": {
                "bearerAuth": {
                    "type": "http",
                    "scheme": "bearer",
                    "bearerFormat": "Cloud Router API key or SDKWork IAM login auth token",
                    "description": (
                        "Bearer credential: a Cloud Router API key (`sk-`/`sp-` prefix) or an "
                        "SDKWork IAM login auth token. An auth-token caller may also send the "
                        "paired dual-token session access token in the `Access-Token` header."
                    ),
                }
            },
            "schemas": {
                "JsonObject": {"type": "object", "additionalProperties": True, "description": "Provider-specific JSON payload accepted by Cloud Router."},
                "DeleteResult": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["id", "object", "deleted"],
                    "properties": {
                        "id": {"type": "string", "description": "Identifier of the deleted resource."},
                        "object": {"type": "string", "description": "Deleted resource object type."},
                        "deleted": {"type": "boolean", "description": "Whether the resource was deleted."},
                    },
                },
                "OpenAiErrorEnvelope": {"type": "object", "additionalProperties": False, "required": ["error"], "properties": {"error": {"$ref": "#/components/schemas/OpenAiError"}}},
                "OpenAiError": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["message", "type", "code"],
                    "properties": {
                        "message": {"type": "string", "description": "Human-readable error message."},
                        "type": {"type": "string", "description": "OpenAI-compatible error type."},
                        "param": {"type": "string", "nullable": True, "description": "Request parameter related to the error when available."},
                        "code": {"type": "string", "description": "Machine-readable error code."},
                        "path": {"type": "string", "description": "Gateway path that produced the error when available."},
                    },
                },
                "OpenAiModelList": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["object", "data"],
                    "properties": {
                        "object": {"type": "string", "enum": ["list"], "description": "Object type, always list."},
                        "data": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiModel"}, "description": "Model objects available to the caller."},
                    },
                },
                "OpenAiModel": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["id", "object", "owned_by"],
                    "properties": {
                        "id": {"type": "string", "description": "Model identifier or Cloud Router catalog key."},
                        "object": {"type": "string", "enum": ["model"], "description": "Object type, always model."},
                        "created": {"type": "integer", "format": "int64", "description": "Unix timestamp in seconds when the model was created, when known."},
                        "displayName": {"type": "string", "description": "Model display name from the Cloud Router catalog."},
                        "owned_by": {"type": "string", "description": "Organization or provider that owns the model."},
                        "vendorDisplayName": {"type": "string", "description": "Display name of the model vendor from the Cloud Router catalog."},
                    },
                },
                "OpenAiModelGroupList": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["object", "data"],
                    "properties": {
                        "object": {"type": "string", "enum": ["list"], "description": "Object type, always list."},
                        "data": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiModelGroup"}, "description": "Account groups the caller can route this model through, in failover priority order."},
                    },
                },
                "OpenAiModelGroup": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["id", "code", "name", "defaultForModel"],
                    "properties": {
                        "id": {"type": "string", "description": "Numeric account group id as a string (wire int64 contract)."},
                        "code": {"type": "string", "description": "Stable account group code."},
                        "name": {"type": "string", "description": "Display name of the account group."},
                        "defaultForModel": {"type": "boolean", "description": "Whether this is the group the model routes through when the caller sends no account-group override."},
                        "saleMultiplier": {"type": "string", "description": "The group's sale multiplier (what a caller on this group pays relative to the catalog price; 1 is list price). Omitted when the catalog carries no group rows."},
                    },
                },
                "OpenAiChatCompletionRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["model", "messages"],
                    "properties": {
                        "model": {"type": "string", "description": "Model id or Cloud Router catalog key routed to a provider account."},
                        "messages": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiChatMessage"}, "description": "Conversation messages in OpenAI-compatible chat format."},
                        "audio": {"$ref": "#/components/schemas/OpenAiChatAudioConfig"},
                        "frequency_penalty": {"type": "number", "minimum": -2, "maximum": 2, "description": "Penalty applied to repeated tokens."},
                        "function_call": {"$ref": "#/components/schemas/OpenAiFunctionCallChoice"},
                        "functions": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiFunctionDefinition"}, "description": "Legacy function definitions passed through for compatible upstreams."},
                        "logit_bias": {"type": "object", "additionalProperties": {"type": "number"}, "description": "Token bias map keyed by token id."},
                        "logprobs": {"type": "boolean", "description": "Whether to return token log probabilities when supported."},
                        "max_completion_tokens": {"type": "integer", "minimum": 1, "description": "Upper bound for generated completion tokens."},
                        "max_tokens": {"type": "integer", "minimum": 1, "description": "Legacy upper bound for generated tokens."},
                        "metadata": {"type": "object", "additionalProperties": True, "description": "Developer-defined metadata attached to the request."},
                        "modalities": {"type": "array", "items": {"type": "string"}, "description": "Requested output modalities, such as text or audio."},
                        "n": {"type": "integer", "minimum": 1, "description": "Number of chat completion choices to generate."},
                        "parallel_tool_calls": {"type": "boolean", "description": "Whether tool calls may be executed in parallel by compatible upstreams."},
                        "prediction": {"$ref": "#/components/schemas/OpenAiPredictionConfig"},
                        "presence_penalty": {"type": "number", "minimum": -2, "maximum": 2, "description": "Penalty applied to new topic tokens."},
                        "reasoning_effort": {"type": "string", "description": "Reasoning effort hint for reasoning models; vendor-specific levels are forwarded verbatim."},
                        "response_format": {"$ref": "#/components/schemas/OpenAiResponseFormat"},
                        "seed": {"type": "integer", "format": "int64", "description": "Best-effort deterministic sampling seed."},
                        "service_tier": {"type": "string", "enum": ["auto", "default", "flex", "priority", "scale"], "description": "Requested upstream service tier when supported; vendor-specific tiers are forwarded verbatim."},
                        "stop": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"type": "string"}}], "description": "Stop sequence or list of stop sequences."},
                        "store": {"type": "boolean", "description": "Whether the upstream should store the chat completion when supported."},
                        "stream": {"type": "boolean", "default": False, "description": "Whether to stream chat completion chunks."},
                        "stream_options": {"$ref": "#/components/schemas/OpenAiStreamOptions"},
                        "temperature": {"type": "number", "minimum": 0, "maximum": 2, "description": "Sampling temperature."},
                        "tool_choice": {"$ref": "#/components/schemas/OpenAiToolChoice"},
                        "tools": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiTool"}, "description": "Tool definitions available to the model."},
                        "top_logprobs": {"type": "integer", "minimum": 0, "description": "Number of most likely tokens to return at each position."},
                        "top_p": {"type": "number", "minimum": 0, "maximum": 1, "description": "Nucleus sampling probability mass."},
                        "user": {"type": "string", "description": "End-user identifier forwarded to compatible upstreams."},
                    },
                },
                "OpenAiChatMessage": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["role"],
                    "properties": {
                        "role": {"type": "string", "enum": ["developer", "system", "user", "assistant", "tool", "function"], "description": "Message role, such as developer, system, user, assistant, tool, or function."},
                        "content": {
                            "oneOf": [
                                {"type": "string"},
                                {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiChatContentPart"}},
                                {"type": "null"},
                            ],
                            "description": "Message content as plain text, multimodal content parts, or null for tool call messages.",
                        },
                        "name": {"type": "string", "description": "Optional participant name for the message."},
                        "tool_call_id": {"type": "string", "description": "Tool call identifier that this tool message answers."},
                        "tool_calls": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiToolCall"}, "description": "Tool calls requested by an assistant message."},
                        "function_call": {"$ref": "#/components/schemas/OpenAiFunctionCall"},
                        "refusal": {"type": "string", "description": "Refusal text emitted by compatible upstreams."},
                    },
                },
                "OpenAiChatContentPart": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "description": "Content part type. Known values include text, image_url, input_audio, file, and refusal; vendor extension types are forwarded verbatim."},
                        "text": {"type": "string", "description": "Text content for text parts."},
                        "image_url": {"$ref": "#/components/schemas/OpenAiChatImageUrl"},
                        "input_audio": {"$ref": "#/components/schemas/OpenAiChatInputAudio"},
                        "file": {"$ref": "#/components/schemas/OpenAiChatFile"},
                    },
                },
                "OpenAiChatAudioConfig": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "voice": {"type": "string", "description": "Voice identifier for audio output."},
                        "format": {"type": "string", "description": "Audio output format requested from the upstream."},
                    },
                },
                "OpenAiPredictionConfig": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "description": "Prediction configuration type."},
                        "content": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiChatContentPart"}}], "description": "Static predicted content."},
                    },
                },
                "OpenAiResponseFormat": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "enum": ["text", "json_object", "json_schema"], "description": "Requested response format type."},
                        "json_schema": {"$ref": "#/components/schemas/OpenAiJsonSchemaFormat"},
                    },
                },
                "OpenAiJsonSchemaFormat": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["name"],
                    "properties": {
                        "name": {"type": "string", "description": "JSON schema response format name."},
                        "description": {"type": "string", "description": "Description of the JSON schema response format."},
                        "schema": {"$ref": "#/components/schemas/OpenAiJsonSchema"},
                        "strict": {"type": "boolean", "description": "Whether strict JSON schema adherence is requested."},
                    },
                },
                "OpenAiJsonSchema": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "type": {
                            "oneOf": [
                                {"type": "string"},
                                {"type": "array", "items": {"type": "string"}},
                            ],
                            "description": "JSON Schema type name or union of type names, for example [\"string\", \"null\"].",
                        },
                        "description": {"type": "string", "description": "JSON schema description."},
                        "properties": {"type": "object", "additionalProperties": {"$ref": "#/components/schemas/OpenAiJsonSchema"}, "description": "Object property schemas."},
                        "required": {"type": "array", "items": {"type": "string"}, "description": "Required object property names."},
                        "items": {
                            "oneOf": [
                                {"$ref": "#/components/schemas/OpenAiJsonSchema"},
                                {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiJsonSchema"}},
                            ],
                            "description": "Element schema, or the draft-07 tuple form with one schema per position.",
                        },
                        "additionalProperties": {"$ref": "#/components/schemas/OpenAiJsonSchemaAdditionalProperties"},
                        "enum": {"type": "array", "items": {}, "description": "Allowed literal values."},
                    },
                },
                "OpenAiJsonSchemaAdditionalProperties": {
                    "oneOf": [
                        {"type": "boolean"},
                        {"$ref": "#/components/schemas/OpenAiJsonSchema"},
                    ],
                    "description": "Official JSON Schema additionalProperties value: false/true or a nested schema.",
                },
                "OpenAiChatImageUrl": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["url"],
                    "properties": {
                        "url": {"type": "string", "description": "Image URL or data URL."},
                        "detail": {"type": "string", "description": "Image detail preference, such as low, high, or auto."},
                    },
                },
                "OpenAiChatInputAudio": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["data", "format"],
                    "properties": {
                        "data": {"type": "string", "description": "Base64-encoded audio data."},
                        "format": {"type": "string", "description": "Input audio format."},
                    },
                },
                "OpenAiChatFile": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "file_id": {"type": "string", "description": "Uploaded file identifier."},
                        "filename": {"type": "string", "description": "Input filename when sending inline file data."},
                        "file_data": {"type": "string", "description": "Inline file data accepted by compatible upstreams."},
                    },
                },
                "OpenAiStreamOptions": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "include_usage": {"type": "boolean", "description": "Whether the final stream event should include token usage."},
                    },
                },
                "OpenAiTool": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "description": "Tool type. Known values include function, custom, web_search, file_search, local_shell, mcp, code_interpreter, and image_generation; vendor extension types are forwarded verbatim."},
                        "function": {"$ref": "#/components/schemas/OpenAiFunctionDefinition"},
                        "name": {"type": "string", "description": "Flat function name used by Responses API function tools."},
                        "description": {"type": "string", "description": "Flat function description used by Responses API function tools."},
                        "parameters": {"$ref": "#/components/schemas/OpenAiJsonSchema"},
                        "strict": {"type": "boolean", "description": "Whether strict JSON Schema adherence is requested."},
                    },
                },
                "OpenAiToolChoice": {
                    "oneOf": [
                        {"type": "string", "enum": ["none", "auto", "required"]},
                        {"$ref": "#/components/schemas/OpenAiNamedToolChoice"},
                    ],
                    "description": "Controls which tool is called by the model.",
                },
                "OpenAiNamedToolChoice": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "description": "Tool type selected by name, including built-in or vendor extension tools."},
                        "function": {"$ref": "#/components/schemas/OpenAiNamedToolChoiceFunction"},
                        "name": {"type": "string", "description": "Flat tool name used by Responses API tool_choice objects."},
                    },
                },
                "OpenAiNamedToolChoiceFunction": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["name"],
                    "properties": {
                        "name": {"type": "string", "description": "Function name to force the model to call."},
                    },
                },
                "OpenAiFunctionCallChoice": {
                    "oneOf": [
                        {"type": "string", "enum": ["none", "auto"]},
                        {"$ref": "#/components/schemas/OpenAiNamedFunctionChoice"},
                    ],
                    "description": "Legacy function calling control.",
                },
                "OpenAiNamedFunctionChoice": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["name"],
                    "properties": {
                        "name": {"type": "string", "description": "Function name to force the model to call."},
                    },
                },
                "OpenAiFunctionDefinition": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["name"],
                    "properties": {
                        "name": {"type": "string", "description": "Function name visible to the model."},
                        "description": {"type": "string", "description": "Function description visible to the model."},
                        "parameters": {"$ref": "#/components/schemas/OpenAiJsonSchema"},
                        "strict": {"type": "boolean", "description": "Whether strict JSON Schema adherence is requested."},
                    },
                },
                "OpenAiToolCall": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["id", "type"],
                    "properties": {
                        "id": {"type": "string", "description": "Tool call identifier."},
                        "type": {"type": "string", "description": "Tool call type, commonly function; vendor extension types are forwarded verbatim."},
                        "function": {"$ref": "#/components/schemas/OpenAiFunctionCall"},
                    },
                },
                "OpenAiFunctionCall": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["name", "arguments"],
                    "properties": {
                        "name": {"type": "string", "description": "Function name selected by the model."},
                        "arguments": {"type": "string", "description": "JSON-serialized function arguments."},
                    },
                },
                "OpenAiChatCompletion": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["id", "object", "created", "model", "choices"],
                    "properties": {
                        "id": {"type": "string", "description": "Chat completion identifier."},
                        "object": {"type": "string", "enum": ["chat.completion"], "description": "Object type, normally chat.completion."},
                        "created": {"type": "integer", "format": "int64", "description": "Unix timestamp in seconds when the completion was created."},
                        "model": {"type": "string", "description": "Model id used by the upstream response."},
                        "choices": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiChatCompletionChoice"}, "description": "Generated chat completion choices."},
                        "usage": {"$ref": "#/components/schemas/OpenAiTokenUsage"},
                        "request_id": {"type": "string", "description": "Upstream request identifier when returned."},
                        "service_tier": {"type": "string", "description": "Service tier used by the upstream when returned."},
                        "system_fingerprint": {"type": "string", "description": "Backend fingerprint for deterministic debugging when returned."},
                    },
                },
                "OpenAiChatCompletionChoice": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["index", "message"],
                    "properties": {
                        "index": {"type": "integer", "description": "Choice index in the response."},
                        "message": {"$ref": "#/components/schemas/OpenAiChatMessage"},
                        "finish_reason": {"type": "string", "description": "Reason generation finished, such as stop, length, content_filter, or tool_calls."},
                        "logprobs": {"$ref": "#/components/schemas/OpenAiChoiceLogprobs"},
                    },
                },
                "OpenAiTokenUsage": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["prompt_tokens", "completion_tokens", "total_tokens"],
                    "properties": {
                        "prompt_tokens": {"type": "integer", "description": "Number of input tokens billed for the request."},
                        "completion_tokens": {"type": "integer", "description": "Number of output tokens generated by the model."},
                        "total_tokens": {"type": "integer", "description": "Total input and output token count."},
                        "prompt_tokens_details": {"$ref": "#/components/schemas/OpenAiPromptTokensDetails"},
                        "completion_tokens_details": {"$ref": "#/components/schemas/OpenAiCompletionTokensDetails"},
                    },
                },
                "OpenAiPromptTokensDetails": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "cached_tokens": {"type": "integer", "description": "Number of input tokens served from cache."},
                        "audio_tokens": {"type": "integer", "description": "Number of input audio tokens."},
                    },
                },
                "OpenAiCompletionTokensDetails": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "reasoning_tokens": {"type": "integer", "description": "Number of reasoning tokens generated."},
                        "audio_tokens": {"type": "integer", "description": "Number of output audio tokens generated."},
                        "accepted_prediction_tokens": {"type": "integer", "description": "Prediction tokens accepted by the model."},
                        "rejected_prediction_tokens": {"type": "integer", "description": "Prediction tokens rejected by the model."},
                    },
                },
                "OpenAiChoiceLogprobs": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "content": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiTokenLogprob"}, "description": "Token log probabilities for generated content."},
                        "refusal": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiTokenLogprob"}, "description": "Token log probabilities for refusal content."},
                    },
                },
                "OpenAiTokenLogprob": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["token", "logprob"],
                    "properties": {
                        "token": {"type": "string", "description": "Token text."},
                        "logprob": {"type": "number", "description": "Token log probability."},
                        "bytes": {"type": "array", "items": {"type": "integer"}, "description": "UTF-8 bytes for the token when returned."},
                        "top_logprobs": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiTopLogprob"}, "description": "Most likely token options at this position."},
                    },
                },
                "OpenAiTopLogprob": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["token", "logprob"],
                    "properties": {
                        "token": {"type": "string", "description": "Candidate token text."},
                        "logprob": {"type": "number", "description": "Candidate token log probability."},
                        "bytes": {"type": "array", "items": {"type": "integer"}, "description": "UTF-8 bytes for the candidate token when returned."},
                    },
                },
                "OpenAiResponsesRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["model"],
                    "properties": {
                        "model": {"type": "string", "description": "Model id or Cloud Router catalog key routed to a provider account."},
                        "input": {
                            "oneOf": [
                                {"type": "string"},
                                {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiResponseInputItem"}},
                            ],
                            "description": "Text or structured multimodal input items for the Responses API.",
                        },
                        "background": {"type": "boolean", "description": "Whether the response may run in the background when supported."},
                        "conversation": {"oneOf": [{"type": "string"}, {"$ref": "#/components/schemas/OpenAiConversationReference"}], "description": "Conversation identifier or object for stateful response creation."},
                        "include": {"type": "array", "items": {"type": "string"}, "description": "Additional response fields to include."},
                        "instructions": {"type": "string", "description": "System or developer instructions for the response."},
                        "max_output_tokens": {"type": "integer", "minimum": 1, "description": "Maximum number of output tokens to generate."},
                        "max_tool_calls": {"type": "integer", "minimum": 1, "description": "Maximum number of tool calls the model may make."},
                        "metadata": {"type": "object", "additionalProperties": True, "description": "Developer-defined metadata attached to the response."},
                        "parallel_tool_calls": {"type": "boolean", "description": "Whether compatible upstreams may issue parallel tool calls."},
                        "previous_response_id": {"type": "string", "description": "Previous response identifier for chained responses."},
                        "prompt": {"$ref": "#/components/schemas/OpenAiPromptReference"},
                        "prompt_cache_key": {"type": "string", "description": "Application supplied cache key for prompt caching."},
                        "reasoning": {"$ref": "#/components/schemas/OpenAiReasoningConfig"},
                        "service_tier": {"type": "string", "enum": ["auto", "default", "flex", "priority", "scale"], "description": "Requested upstream service tier when supported; vendor-specific tiers are forwarded verbatim."},
                        "store": {"type": "boolean", "description": "Whether the upstream should store the response."},
                        "stream": {"type": "boolean", "default": False, "description": "Whether to stream response events."},
                        "temperature": {"type": "number", "minimum": 0, "maximum": 2, "description": "Sampling temperature."},
                        "text": {"$ref": "#/components/schemas/OpenAiTextConfig"},
                        "tool_choice": {"$ref": "#/components/schemas/OpenAiToolChoice"},
                        "tools": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiTool"}, "description": "Tools available to the model."},
                        "top_logprobs": {"type": "integer", "minimum": 0, "description": "Number of likely token options to include when logprobs are requested."},
                        "top_p": {"type": "number", "minimum": 0, "maximum": 1, "description": "Nucleus sampling probability mass."},
                        "truncation": {"type": "string", "enum": ["auto", "disabled"], "description": "Input truncation strategy for long context requests."},
                        "user": {"type": "string", "description": "End-user identifier forwarded to compatible upstreams."},
                    },
                },
                "OpenAiConversationReference": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "id": {"type": "string", "description": "Conversation identifier."},
                    },
                },
                "OpenAiPromptReference": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "id": {"type": "string", "description": "Reusable prompt identifier."},
                        "version": {"type": "string", "description": "Reusable prompt version."},
                        "variables": {"type": "object", "additionalProperties": True, "description": "Prompt variables supplied by the caller."},
                    },
                },
                "OpenAiReasoningConfig": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "effort": {"type": "string", "enum": ["none", "minimal", "low", "medium", "high", "xhigh"], "description": "Reasoning effort hint; vendor-specific levels such as xhigh are forwarded verbatim."},
                        "summary": {"type": "string", "enum": ["auto", "concise", "detailed"], "description": "Reasoning summary behavior when supported."},
                    },
                },
                "OpenAiTextConfig": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "format": {"$ref": "#/components/schemas/OpenAiResponseFormat"},
                    },
                },
                "OpenAiResponseInputItem": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "role": {"type": "string", "enum": ["developer", "system", "user", "assistant", "tool", "function"], "description": "Input item role, commonly user, assistant, developer, or system."},
                        "content": {
                            "oneOf": [
                                {"type": "string"},
                                {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiResponseInputContentPart"}},
                            ],
                            "description": "Input item content as text or typed input content parts.",
                        },
                        "type": {"type": "string", "description": "Input item type when using typed Responses API items."},
                        "id": {"type": "string", "description": "Input item identifier when referencing an existing item."},
                        "status": {"type": "string", "description": "Input item status when supplied by upstream state."},
                    },
                },
                "OpenAiResponseInputContentPart": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "description": "Responses API input content part type. Known values include input_text, input_image, input_file, input_audio, output_text, output_audio, refusal, and reasoning_text; vendor extension types are forwarded verbatim."},
                        "text": {"type": "string", "description": "Text for input_text parts."},
                        "image_url": {"type": "string", "description": "Image URL for input_image parts."},
                        "detail": {"type": "string", "description": "Image detail preference when supported."},
                        "file_id": {"type": "string", "description": "Uploaded file identifier for input_file parts."},
                        "filename": {"type": "string", "description": "Filename for inline file inputs."},
                        "file_data": {"type": "string", "description": "Inline file data for compatible upstreams."},
                    },
                },
                "OpenAiResponse": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["id", "object", "model", "output"],
                    "properties": {
                        "id": {"type": "string", "description": "Response identifier."},
                        "object": {"type": "string", "enum": ["response"], "description": "Object type, normally response."},
                        "created_at": {"type": "integer", "format": "int64", "description": "Unix timestamp in seconds when the response was created."},
                        "status": {"type": "string", "enum": ["queued", "in_progress", "completed", "failed", "cancelled", "incomplete"], "description": "Response status."},
                        "model": {"type": "string", "description": "Model id used by the upstream response."},
                        "output": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiResponseOutputItem"}, "description": "Output items generated by the response."},
                        "output_text": {"type": "string", "description": "Convenience text output when returned by the upstream."},
                        "usage": {"$ref": "#/components/schemas/OpenAiResponseUsage"},
                        "error": {"$ref": "#/components/schemas/OpenAiResponseError"},
                        "incomplete_details": {"$ref": "#/components/schemas/OpenAiIncompleteDetails"},
                    },
                },
                "OpenAiResponseOutputItem": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "id": {"type": "string", "description": "Output item identifier."},
                        "type": {"type": "string", "enum": ["message", "function_call", "web_search_call", "file_search_call", "computer_call", "reasoning"], "description": "Output item type."},
                        "role": {"type": "string", "enum": ["developer", "system", "user", "assistant", "tool", "function"], "description": "Role for message output items."},
                        "status": {"type": "string", "description": "Status for the output item."},
                        "content": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiResponseOutputContent"}, "description": "Content parts for message output items."},
                    },
                },
                "OpenAiResponseOutputContent": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "enum": ["output_text", "refusal"], "description": "Output content type."},
                        "text": {"type": "string", "description": "Text emitted by output_text content parts."},
                        "refusal": {"type": "string", "description": "Refusal text emitted by refusal content parts."},
                        "annotations": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiAnnotation"}, "description": "Annotations attached to the output text."},
                    },
                },
                "OpenAiResponseError": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "code": {"type": "string", "description": "Response error code."},
                        "message": {"type": "string", "description": "Human-readable response error message."},
                        "param": {"type": "string", "description": "Parameter related to the response error."},
                        "type": {"type": "string", "description": "Response error type."},
                    },
                },
                "OpenAiIncompleteDetails": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["reason"],
                    "properties": {
                        "reason": {"type": "string", "enum": ["max_output_tokens", "content_filter"], "description": "Reason the response is incomplete."},
                    },
                },
                "OpenAiAnnotation": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "enum": ["file_citation", "url_citation", "file_path"], "description": "Annotation type."},
                        "file_id": {"type": "string", "description": "Referenced file identifier when applicable."},
                        "filename": {"type": "string", "description": "Referenced filename when applicable."},
                        "index": {"type": "integer", "description": "Annotation index when returned by the upstream."},
                        "url": {"type": "string", "description": "Referenced URL when applicable."},
                        "title": {"type": "string", "description": "Referenced URL title when applicable."},
                        "start_index": {"type": "integer", "description": "Start character index for the annotation."},
                        "end_index": {"type": "integer", "description": "End character index for the annotation."},
                    },
                },
                "OpenAiResponseUsage": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["input_tokens", "output_tokens", "total_tokens"],
                    "properties": {
                        "input_tokens": {"type": "integer", "description": "Number of input tokens billed for the response."},
                        "output_tokens": {"type": "integer", "description": "Number of output tokens generated by the response."},
                        "total_tokens": {"type": "integer", "description": "Total input and output token count."},
                        "input_tokens_details": {"$ref": "#/components/schemas/OpenAiResponseInputTokensDetails"},
                        "output_tokens_details": {"$ref": "#/components/schemas/OpenAiResponseOutputTokensDetails"},
                    },
                },
                "OpenAiResponseInputTokensDetails": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "cached_tokens": {"type": "integer", "description": "Input tokens served from cache."},
                    },
                },
                "OpenAiResponseOutputTokensDetails": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "reasoning_tokens": {"type": "integer", "description": "Reasoning tokens generated by the response."},
                    },
                },
                "OpenAiEmbeddingsRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["model", "input"],
                    "properties": {
                        "model": {"type": "string", "description": "Embedding model id or Cloud Router catalog key routed to a provider account."},
                        "input": {
                            "oneOf": [
                                {"type": "string"},
                                {"type": "array", "items": {"type": "string"}},
                                {"type": "array", "items": {"type": "integer"}},
                                {"type": "array", "items": {"type": "array", "items": {"type": "integer"}}},
                            ],
                            "description": "Input text, text array, token array, or token array batch to embed.",
                        },
                        "encoding_format": {"type": "string", "enum": ["float", "base64"], "description": "Format for returned embeddings."},
                        "dimensions": {"type": "integer", "minimum": 1, "description": "Requested embedding dimensionality when supported by the model."},
                        "user": {"type": "string", "description": "End-user identifier forwarded to compatible upstreams."},
                    },
                },
                "OpenAiEmbeddingList": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["object", "data", "usage"],
                    "properties": {
                        "object": {"type": "string", "enum": ["list"], "description": "Object type, always list."},
                        "data": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiEmbedding"}, "description": "Embedding vectors in input order."},
                        "model": {"type": "string", "description": "Embedding model used by the upstream response."},
                        "usage": {"$ref": "#/components/schemas/OpenAiEmbeddingUsage"},
                    },
                },
                "OpenAiEmbedding": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["object", "index", "embedding"],
                    "properties": {
                        "object": {"type": "string", "enum": ["embedding"], "description": "Object type, always embedding."},
                        "index": {"type": "integer", "description": "Index of the embedding in the input batch."},
                        "embedding": {
                            "oneOf": [
                                {"type": "array", "items": {"type": "number"}},
                                {"type": "string"},
                            ],
                            "description": "Embedding vector as floats, or base64-encoded vector when requested.",
                        },
                    },
                },
                "OpenAiEmbeddingUsage": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["prompt_tokens", "total_tokens"],
                    "properties": {
                        "prompt_tokens": {"type": "integer", "description": "Number of input tokens embedded."},
                        "total_tokens": {"type": "integer", "description": "Total token count for the embedding request."},
                    },
                },
                "OpenAiImageGenerationRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["model", "prompt"],
                    "description": "OpenAI-compatible image generation request (`POST /v1/images/generations`).",
                    "properties": {
                        "model": {"type": "string", "description": "Image model id such as gpt-image-2 or dall-e-3, or a Cloud Router catalog key."},
                        "prompt": {"type": "string", "description": "Text prompt describing the image to generate; at most 32000 characters."},
                        "n": {"type": "integer", "minimum": 1, "maximum": 10, "default": 1, "description": "Number of images to generate in [1, 10]."},
                        "quality": {"type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "auto", "standard", "hd"], "default": "auto", "description": "Output quality; `standard`/`hd` are legacy DALL-E values."},
                        "response_format": {"type": "string", "enum": ["url", "b64_json"], "description": "Legacy response format for retired image models."},
                        "output_format": {"type": "string", "enum": ["png", "webp", "jpeg", "gif", "svg"], "default": "png", "description": "Returned image format."},
                        "output_compression": {"type": "integer", "minimum": 0, "maximum": 100, "default": 100, "description": "Compression level for `webp` or `jpeg` output."},
                        "stream": {"type": "boolean", "default": False, "description": "Stream partial image results as events."},
                        "partial_images": {"type": "integer", "minimum": 0, "maximum": 3, "default": 0, "description": "Number of partial images emitted while streaming."},
                        "size": {"type": "string", "description": "Requested image size, for example `auto`, `1024x1024`, or `1536x1024`; custom `WIDTHxHEIGHT` is supported by newer models."},
                        "moderation": {"type": "string", "enum": ["low", "auto"], "default": "auto", "description": "Content-moderation level."},
                        "background": {"type": "string", "enum": ["transparent", "opaque", "auto"], "default": "auto", "description": "Output background."},
                        "style": {"type": "string", "enum": ["vivid", "natural"], "description": "Legacy style for retired image models."},
                        "safety_identifier": {"type": "string", "maxLength": 128, "description": "Stable end-user identifier for safety monitoring."},
                        "user": {"type": "string", "description": "Deprecated end-user identifier; use `safety_identifier`."},
                        "frame_count": {"type": "integer", "minimum": 2, "maximum": 16, "description": "Number of frames for GIF output; only with `output_format=gif`."},
                        "frame_duration_ms": {"type": "integer", "minimum": 20, "description": "Delay per GIF frame in milliseconds."},
                        "complexity": {"type": "string", "enum": ["low", "medium", "high"], "description": "Planning compute independently of rendering quality."},
                        "svg": {"type": "object", "additionalProperties": True, "description": "SVG authoring selection; requires `output_format=svg`."},
                    },
                },
                "OpenAiImageEditRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["images", "prompt"],
                    "description": "OpenAI-compatible image edit request (JSON form, `POST /v1/images/edits`).",
                    "properties": {
                        "model": {"type": "string", "description": "Image edit model id or Cloud Router catalog key."},
                        "images": {"type": "array", "minItems": 1, "maxItems": 16, "items": {"$ref": "#/components/schemas/OpenAiImageReferenceInput"}, "description": "Input image references to edit; up to 16."},
                        "prompt": {"type": "string", "minLength": 1, "maxLength": 32000, "description": "Text prompt describing the edit."},
                        "mask": {"type": "object", "additionalProperties": True, "description": "Mask reference: exactly one of `image_url` or `file_id`."},
                        "markup": {"type": "object", "additionalProperties": True, "description": "Markup reference: exactly one of `image_url` or `file_id`."},
                        "n": {"type": "integer", "minimum": 1, "maximum": 10, "default": 1, "description": "Number of edited images to generate."},
                        "quality": {"type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "auto"], "default": "auto", "description": "Output quality."},
                        "input_fidelity": {"type": "string", "enum": ["high", "low"], "description": "How closely the model matches input style and facial features."},
                        "size": {"type": "string", "description": "Requested output size, including custom `WIDTHxHEIGHT` for newer models."},
                        "safety_identifier": {"type": "string", "maxLength": 128, "description": "Stable end-user identifier for safety monitoring."},
                        "user": {"type": "string", "description": "Deprecated end-user identifier; use `safety_identifier`."},
                        "output_format": {"type": "string", "enum": ["png", "webp", "jpeg", "gif", "svg"], "default": "png", "description": "Returned image format."},
                        "output_compression": {"type": "integer", "minimum": 0, "maximum": 100, "description": "Compression level for `jpeg` or `webp`."},
                        "moderation": {"type": "string", "enum": ["low", "auto"], "default": "auto", "description": "Content-moderation level."},
                        "background": {"type": "string", "enum": ["transparent", "opaque", "auto"], "default": "auto", "description": "Output background."},
                        "stream": {"type": "boolean", "default": False, "description": "Stream partial image results as events."},
                        "partial_images": {"type": "integer", "minimum": 0, "maximum": 3, "default": 0, "description": "Number of partial images emitted while streaming."},
                        "frame_count": {"type": "integer", "minimum": 2, "maximum": 16, "description": "Number of frames for GIF output."},
                        "frame_duration_ms": {"type": "integer", "minimum": 20, "description": "Delay per GIF frame in milliseconds."},
                        "complexity": {"type": "string", "enum": ["low", "medium", "high"], "description": "Planning compute independently of rendering quality."},
                        "svg": {"type": "object", "additionalProperties": True, "description": "SVG authoring selection; requires `output_format=svg`."},
                    },
                },
                "OpenAiImageEditMultipartRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["model", "prompt", "image"],
                    "description": "OpenAI-compatible image edit request (multipart form).",
                    "properties": {
                        "model": {"type": "string", "description": "Image edit model id."},
                        "image": {"$ref": "#/components/schemas/OpenAiBinaryFilePart"},
                        "prompt": {"type": "string", "description": "Text prompt describing the edit."},
                        "mask": {"$ref": "#/components/schemas/OpenAiBinaryFilePart"},
                        "markup": {"type": "string", "description": "Markup image reference."},
                        "n": {"type": "integer", "minimum": 1, "maximum": 10, "description": "Number of edited images to generate."},
                        "quality": {"type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "auto"], "description": "Output quality."},
                        "input_fidelity": {"type": "string", "enum": ["high", "low"], "description": "Input style and facial-feature fidelity."},
                        "size": {"type": "string", "description": "Requested output size."},
                        "response_format": {"type": "string", "enum": ["url", "b64_json"], "description": "Legacy response format."},
                        "output_format": {"type": "string", "enum": ["png", "webp", "jpeg", "gif", "svg"], "description": "Returned image format."},
                        "output_compression": {"type": "integer", "minimum": 0, "maximum": 100, "description": "Compression level for `jpeg` or `webp`."},
                        "moderation": {"type": "string", "enum": ["low", "auto"], "description": "Content-moderation level."},
                        "background": {"type": "string", "enum": ["transparent", "opaque", "auto"], "description": "Output background."},
                        "stream": {"type": "boolean", "description": "Stream partial image results as events."},
                        "partial_images": {"type": "integer", "minimum": 0, "maximum": 3, "description": "Number of partial images emitted while streaming."},
                        "safety_identifier": {"type": "string", "maxLength": 128, "description": "Stable end-user identifier for safety monitoring."},
                        "user": {"type": "string", "description": "Deprecated end-user identifier."},
                        "frame_count": {"type": "integer", "minimum": 2, "maximum": 16, "description": "Number of frames for GIF output."},
                        "frame_duration_ms": {"type": "integer", "minimum": 20, "description": "Delay per GIF frame in milliseconds."},
                        "complexity": {"type": "string", "enum": ["low", "medium", "high"], "description": "Planning compute independently of rendering quality."},
                        "svg": {"type": "object", "additionalProperties": True, "description": "SVG authoring selection; requires `output_format=svg`."},
                    },
                },
                "OpenAiImageVariationRequest": {"type": "object", "additionalProperties": True, "required": ["model", "image"], "properties": {"model": {"type": "string", "description": "Image variation model id or Cloud Router catalog key."}, "image": {"$ref": "#/components/schemas/OpenAiImageReferenceInput"}, "size": {"type": "string", "description": "Requested image size."}}},
                "OpenAiImageVariationMultipartRequest": {"type": "object", "additionalProperties": True, "required": ["model", "image"], "properties": {"model": {"type": "string", "description": "Image variation model id or Cloud Router catalog key."}, "image": {"$ref": "#/components/schemas/OpenAiBinaryFilePart"}, "size": {"type": "string", "description": "Requested image size."}}},
                "OpenAiAudioTranscriptionRequest": {"type": "object", "additionalProperties": True, "required": ["model", "file"], "properties": {"model": {"type": "string", "description": "Transcription model id or Cloud Router catalog key."}, "file": {"$ref": "#/components/schemas/OpenAiFileReferenceInput"}, "language": {"type": "string", "description": "Optional source language hint."}, "prompt": {"type": "string", "description": "Optional text prompt to guide transcription."}, "response_format": {"type": "string", "description": "Desired transcription response format."}}},
                "OpenAiAudioTranscriptionMultipartRequest": {"type": "object", "additionalProperties": True, "required": ["model", "file"], "properties": {"model": {"type": "string", "description": "Transcription model id or Cloud Router catalog key."}, "file": {"$ref": "#/components/schemas/OpenAiBinaryFilePart"}, "language": {"type": "string", "description": "Optional source language hint."}, "prompt": {"type": "string", "description": "Optional text prompt to guide transcription."}, "response_format": {"type": "string", "description": "Desired transcription response format."}}},
                "OpenAiAudioTranslationRequest": {"type": "object", "additionalProperties": True, "required": ["model", "file"], "properties": {"model": {"type": "string", "description": "Translation model id or Cloud Router catalog key."}, "file": {"$ref": "#/components/schemas/OpenAiFileReferenceInput"}, "prompt": {"type": "string", "description": "Optional text prompt to guide translation."}, "response_format": {"type": "string", "description": "Desired translation response format."}}},
                "OpenAiAudioTranslationMultipartRequest": {"type": "object", "additionalProperties": True, "required": ["model", "file"], "properties": {"model": {"type": "string", "description": "Translation model id or Cloud Router catalog key."}, "file": {"$ref": "#/components/schemas/OpenAiBinaryFilePart"}, "prompt": {"type": "string", "description": "Optional text prompt to guide translation."}, "response_format": {"type": "string", "description": "Desired translation response format."}}},
                "OpenAiVoiceConsentMultipartRequest": {"type": "object", "additionalProperties": True, "required": ["file"], "properties": {"file": {"type": "string", "format": "binary", "description": "Voice consent file."}, "name": {"type": "string", "description": "Human-readable voice consent name."}, "metadata": {"type": "object", "additionalProperties": True, "description": "Provider-specific metadata for the voice consent."}}},
                "OpenAiFileUploadRequest": {"type": "object", "additionalProperties": True, "required": ["file", "purpose"], "properties": {"file": {"type": "string", "format": "binary", "description": "File bytes to upload."}, "purpose": {"type": "string", "description": "OpenAI-compatible file purpose, such as assistants, batch, fine-tune, vision, or provider-specific values."}}},
                "OpenAiUploadPartMultipartRequest": {"type": "object", "additionalProperties": True, "required": ["data"], "properties": {"data": {"type": "string", "format": "binary", "description": "Binary upload part data."}}},
                "OpenAiRealtimeCallMultipartRequest": {"type": "object", "additionalProperties": True, "required": ["sdp"], "properties": {"sdp": {"type": "string", "description": "WebRTC SDP offer."}, "session": {"type": "string", "description": "JSON-serialized realtime session configuration."}}},
                "SdpResponse": {"type": "string", "description": "WebRTC SDP answer returned as application/sdp."},
                "ProviderMultipartRequest": {"type": "object", "additionalProperties": True, "description": "Provider-specific multipart form fields and binary files."},
                "OpenAiConversationCreateRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "metadata": {
                            "type": "object",
                            "additionalProperties": {"type": "string"},
                            "description": "Developer-defined metadata attached to the conversation.",
                        },
                        "items": {
                            "type": "array",
                            "description": "Initial input items to add to the conversation.",
                            "items": {"$ref": "#/components/schemas/OpenAiConversationItemCreateRequest"},
                        },
                    },
                },
                "OpenAiConversationUpdateRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "properties": {
                        "metadata": {
                            "type": "object",
                            "additionalProperties": {"type": "string"},
                            "description": "Replacement metadata for the conversation.",
                        },
                    },
                },
                "OpenAiConversation": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["id", "object", "created_at"],
                    "properties": {
                        "id": {"type": "string", "description": "Conversation identifier."},
                        "object": {"type": "string", "enum": ["conversation"], "description": "Object type, always conversation."},
                        "created_at": {"type": "integer", "format": "int64", "description": "Unix timestamp in seconds when the conversation was created."},
                        "metadata": {
                            "type": "object",
                            "additionalProperties": {"type": "string"},
                            "description": "Developer-defined metadata attached to the conversation.",
                        },
                    },
                },
                "OpenAiConversationList": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["object", "data"],
                    "properties": {
                        "object": {"type": "string", "enum": ["list"], "description": "Object type, always list."},
                        "data": {
                            "type": "array",
                            "items": {"$ref": "#/components/schemas/OpenAiConversation"},
                            "description": "Conversation objects in the requested page.",
                        },
                        "first_id": {"type": "string", "nullable": True, "description": "Identifier of the first object in the page."},
                        "last_id": {"type": "string", "nullable": True, "description": "Identifier of the last object in the page."},
                        "has_more": {"type": "boolean", "description": "Whether additional pages are available."},
                    },
                },
                "OpenAiConversationItemCreateRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["items"],
                    "description": "OpenAI-compatible request to add items to a conversation (`POST /v1/conversations/{conversation_id}/items`).",
                    "properties": {
                        "items": {
                            "type": "array",
                            "minItems": 1,
                            "items": {
                                "type": "object",
                                "additionalProperties": True,
                                "required": ["type"],
                                "description": "One conversation item to add.",
                                "properties": {
                                    "type": {"type": "string", "description": "Conversation item type such as message, reasoning, or tool_call."},
                                    "role": {"type": "string", "description": "Message role when the item represents a message."},
                                    "content": {"type": "array", "items": {"$ref": "#/components/schemas/OpenAiConversationContentPart"}, "description": "Text or multimodal content parts."},
                                },
                            },
                            "description": "Items to add to the conversation.",
                        },
                    },
                },
                "OpenAiConversationItem": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["id", "object", "type"],
                    "properties": {
                        "id": {"type": "string", "description": "Conversation item identifier."},
                        "object": {"type": "string", "enum": ["conversation.item"], "description": "Object type, always conversation.item."},
                        "type": {"type": "string", "description": "Conversation item type."},
                        "role": {"type": "string", "description": "Message role when the item represents a message."},
                        "content": {
                            "type": "array",
                            "items": {"$ref": "#/components/schemas/OpenAiConversationContentPart"},
                            "description": "Text or multimodal content parts for the item.",
                        },
                        "status": {"type": "string", "description": "Provider item status when returned by the upstream."},
                        "created_at": {"type": "integer", "format": "int64", "description": "Unix timestamp in seconds when the item was created."},
                        "metadata": {
                            "type": "object",
                            "additionalProperties": {"type": "string"},
                            "description": "Developer-defined metadata attached to the item.",
                        },
                    },
                },
                "OpenAiConversationItemList": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["object", "data"],
                    "properties": {
                        "object": {"type": "string", "enum": ["list"], "description": "Object type, always list."},
                        "data": {
                            "type": "array",
                            "items": {"$ref": "#/components/schemas/OpenAiConversationItem"},
                            "description": "Conversation items in the requested page.",
                        },
                        "first_id": {"type": "string", "nullable": True, "description": "Identifier of the first object in the page."},
                        "last_id": {"type": "string", "nullable": True, "description": "Identifier of the last object in the page."},
                        "has_more": {"type": "boolean", "description": "Whether additional pages are available."},
                    },
                },
                "OpenAiConversationContentPart": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["type"],
                    "properties": {
                        "type": {"type": "string", "description": "Content part type, such as input_text, output_text, input_image, or provider-specific type."},
                        "text": {"type": "string", "description": "Text content for text parts."},
                        "image_url": {"type": "string", "description": "Image URL for image parts when represented as a URL."},
                        "file_id": {"type": "string", "description": "Uploaded file identifier for file-backed content parts."},
                    },
                },
                "ViduTextToVideoRequest": {"type": "object", "additionalProperties": True, "required": ["model", "prompt"], "properties": self._vidu_video_request_properties()},
                "ViduImageToVideoRequest": {"type": "object", "additionalProperties": True, "required": ["model", "images"], "properties": {**{key: value for key, value in self._vidu_video_request_properties().items() if key != "aspect_ratio"}, "images": {"type": "array", "items": {"type": "string"}, "description": "Source image URLs or Vidu-supported image references."}, "is_rec": {"type": "boolean", "description": "Let Vidu recommend the prompt for the supplied image."}}},
                "ViduReferenceToVideoRequest": {"type": "object", "additionalProperties": True, "required": ["model", "images"], "properties": {**self._vidu_video_request_properties(), "images": {"type": "array", "items": {"type": "string"}, "description": "Reference image URLs or Vidu-supported image references."}, "subjects": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Subject-library references."}, "auto_subjects": {"type": "boolean", "description": "Automatically bind subjects from the prompt."}, "bgm": {"type": "boolean", "description": "Whether to add generated background music."}, "sounds": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Sound references."}, "movement_amplitude": {"type": "string", "description": "Movement amplitude option supported by reference-to-video models."}}},
                "ViduStartEndToVideoRequest": {"type": "object", "additionalProperties": True, "required": ["model", "images"], "properties": {**{key: value for key, value in self._vidu_video_request_properties().items() if key != "aspect_ratio"}, "images": {"type": "array", "items": {"type": "string"}, "description": "Start and end image URLs or Vidu-supported image references."}}},
                "ViduReferenceToImageRequest": {"type": "object", "additionalProperties": True, "required": ["model", "prompt"], "properties": {**self._vidu_image_request_properties(), "images": {"type": "array", "items": {"type": "string"}, "description": "Reference image URLs or Vidu-supported image references."}}},
                "ViduVideoGenerationTask": {"type": "object", "additionalProperties": True, "properties": self._vidu_task_properties("video")},
                "ViduImageGenerationTask": {"type": "object", "additionalProperties": True, "properties": {**self._vidu_task_properties("image"), "images": {"type": "array", "items": {"type": "string"}, "description": "Images echoed back by Vidu for the image task."}, "callback_url": {"type": "string", "description": "Callback URL echoed back by Vidu."}}},
                "ViduTemplateTask": {"type": "object", "additionalProperties": True, "properties": {**self._vidu_task_properties("template"), "template": {"type": "string", "description": "Scene template echoed back by Vidu."}, "images": {"type": "array", "items": {"type": "string"}, "description": "Template input images echoed back by Vidu."}, "bgm": {"type": "boolean", "description": "Whether background music was requested."}}},
                "ViduTaskCreationsResponse": {"type": "object", "additionalProperties": True, "properties": {**self._vidu_task_properties("creation"), "creations": {"type": "array", "items": {"$ref": "#/components/schemas/ViduCreation"}, "description": "Vidu creation records for the task."}}},
                "ViduTemplateRequest": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["template", "images"],
                    "description": "Vidu scene-template request (`POST /ent/v2/template`).",
                    "properties": {
                        "template": {"type": "string", "description": "Template id such as `hugging`; each template accepts its own extra parameters."},
                        "images": {"type": "array", "items": {"type": "string"}, "description": "Input image URLs or Base64 data URLs."},
                        "video_urls": {"type": "array", "items": {"type": "string"}, "description": "Motion reference video URLs for motion-control templates such as `motion_control_2`."},
                        "prompt": {"type": "string", "description": "Text prompt; required for some templates such as `subject_3`."},
                        "seed": {"type": "integer", "format": "int64", "description": "Optional deterministic seed."},
                        "aspect_ratio": {"type": "string", "description": "Requested aspect ratio; supported values depend on the template."},
                        "area": {"type": "string", "description": "Region option for the `exotic_princess` template."},
                        "beast": {"type": "string", "description": "Beast option for the `beast_companion` template."},
                        "bgm": {"type": "boolean", "description": "Whether Vidu adds generated background music."},
                        "payload": {"type": "string", "maxLength": 1048576, "description": "Opaque payload forwarded to Vidu."},
                        "watermark": {"type": "boolean", "description": "Whether the output carries the Vidu watermark."},
                        "wm_position": {"type": "integer", "minimum": 1, "maximum": 4, "description": "Watermark position."},
                        "wm_url": {"type": "string", "description": "Custom watermark image URL."},
                        "meta_data": {"type": "string", "description": "JSON metadata string forwarded to Vidu."},
                        "off_peak": {"type": "boolean", "description": "Off-peak generation at a lower price."},
                        "callback_url": {"type": "string", "description": "Optional callback URL."},
                    },
                },
                **self._provider_shared_schemas(),
                **self._google_provider_schemas(),
                **self._anthropic_provider_schemas(),
                **self._media_provider_schemas(),
                **self._recharge_schemas(),
            },
        }

    def _provider_shared_schemas(self) -> dict[str, Any]:
        return {
            "ProviderJsonValue": {
                "description": "A JSON value forwarded to or returned by a provider extension point.",
                "oneOf": [
                    {"type": "string"},
                    {"type": "number"},
                    {"type": "integer"},
                    {"type": "boolean"},
                    {"$ref": "#/components/schemas/ProviderJsonNull"},
                    {"type": "array", "items": {"$ref": "#/components/schemas/ProviderJsonValue"}},
                    {"$ref": "#/components/schemas/ProviderJsonObject"},
                ],
            },
            "ProviderJsonNull": {
                "type": "string",
                "nullable": True,
                "enum": [None],
                "description": "Reusable OpenAPI 3.0 nullable JSON null value module.",
            },
            "ProviderJsonObject": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "description": "A named JSON object module for provider-defined key-value payloads.",
            },
            "ProviderMetadata": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "description": "Caller or provider metadata represented as JSON key-value pairs.",
            },
            "ProviderGeneratedMediaMetadata": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "description": "Provider-specific metadata for a generated media asset.",
            },
            "ProviderJsonSchema": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "type": {"type": "string", "description": "JSON Schema type name."},
                    "description": {"type": "string", "description": "Human-readable schema description."},
                    "enum": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderJsonValue"}, "description": "Allowed literal values."},
                    "items": {"$ref": "#/components/schemas/ProviderJsonSchema"},
                    "properties": {"type": "object", "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonSchema"}, "description": "Object property schemas keyed by field name."},
                    "required": {"type": "array", "items": {"type": "string"}, "description": "Required object property names."},
                    "additionalProperties": {
                        "oneOf": [
                            {"type": "boolean"},
                            {"$ref": "#/components/schemas/ProviderJsonSchema"},
                        ],
                        "description": "JSON Schema additionalProperties value.",
                    },
                },
                "description": "Reusable JSON Schema object used by provider tool definitions.",
            },
            "ProviderTaskResult": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "id": {"type": "string", "description": "Provider result identifier."},
                    "status": {"type": "string", "description": "Provider result status."},
                    "text": {"type": "string", "description": "Generated text output when returned by the provider."},
                    "content": {"type": "array", "items": {"$ref": "#/components/schemas/VolcengineContentPart"}, "description": "Generated or transformed content parts."},
                    "images": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderGeneratedMedia"}, "description": "Generated image assets."},
                    "videos": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderGeneratedMedia"}, "description": "Generated video assets."},
                    "audios": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderGeneratedMedia"}, "description": "Generated audio assets."},
                    "metadata": {"$ref": "#/components/schemas/ProviderMetadata"},
                },
                "description": "Provider task result payload with common media result fields and typed extension values.",
            },
            "ViduCreation": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "id": {"type": "string", "description": "Vidu creation identifier."},
                    "type": {"type": "string", "description": "Creation object type."},
                    "url": {"type": "string", "description": "Primary creation URL."},
                    "uri": {"type": "string", "description": "Provider URI for the creation."},
                    "video_url": {"type": "string", "description": "Generated video URL."},
                    "image_url": {"type": "string", "description": "Generated image URL."},
                    "audio_url": {"type": "string", "description": "Generated audio URL."},
                    "cover_url": {"type": "string", "description": "Cover image URL."},
                    "watermarked_url": {"type": "string", "description": "Watermarked creation URL."},
                    "duration": {"type": "number", "description": "Media duration in seconds."},
                    "width": {"type": "integer", "description": "Media width in pixels."},
                    "height": {"type": "integer", "description": "Media height in pixels."},
                    "created_at": {"type": "string", "description": "Creation timestamp."},
                    "metadata": {"$ref": "#/components/schemas/ProviderGeneratedMediaMetadata"},
                },
                "description": "Generated media record returned by Vidu task creation endpoints.",
            },
        }

    def _google_provider_schemas(self) -> dict[str, Any]:
        return {
            "GoogleGenerateContentRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["contents"],
                "properties": {
                    "contents": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleContent"}, "description": "Conversation contents sent to the Gemini model."},
                    "tools": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleTool"}, "description": "Tool definitions available to the Gemini model."},
                    "toolConfig": {"$ref": "#/components/schemas/GoogleToolConfig"},
                    "safetySettings": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleSafetySetting"}, "description": "Safety settings overriding model defaults."},
                    "systemInstruction": {"$ref": "#/components/schemas/GoogleContent"},
                    "generationConfig": {"$ref": "#/components/schemas/GoogleGenerationConfig"},
                    "cachedContent": {"type": "string", "description": "Cached content resource name to reuse for the request."},
                    "store": {"type": "boolean", "description": "Logging behavior for this request; takes precedence over the project default."},
                    "continuationToken": {"type": "string", "description": "Opaque continuation token used to resume generation from a previous request."},
                    "serviceTier": {"type": "string", "enum": ["unspecified", "standard", "flex", "priority"], "description": "Service tier of the request."},
                    "labels": {"type": "object", "additionalProperties": {"type": "string"}, "description": "User-defined labels attached to the request."},
                    "model": {"type": "string", "description": "Model resource name, `models/{model}`; the path parameter is authoritative when both are present."},
                },
            },
            "GoogleGenerateContentResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "candidates": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleCandidate"}, "description": "Candidate responses returned by Gemini."},
                    "promptFeedback": {"$ref": "#/components/schemas/GooglePromptFeedback"},
                    "usageMetadata": {"$ref": "#/components/schemas/GoogleUsageMetadata"},
                    "modelVersion": {"type": "string", "description": "Model version that generated the response."},
                    "responseId": {"type": "string", "description": "Provider response identifier."},
                },
            },
            "GoogleContent": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "role": {"type": "string", "description": "Content role, such as user or model."},
                    "parts": {"type": "array", "items": {"$ref": "#/components/schemas/GooglePart"}, "description": "Ordered content parts."},
                },
            },
            "GooglePart": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "text": {"type": "string", "description": "Text content part."},
                    "inlineData": {"$ref": "#/components/schemas/GoogleBlob"},
                    "fileData": {"$ref": "#/components/schemas/GoogleFileData"},
                    "functionCall": {"$ref": "#/components/schemas/GoogleFunctionCall"},
                    "functionResponse": {"$ref": "#/components/schemas/GoogleFunctionResponse"},
                    "executableCode": {"$ref": "#/components/schemas/GoogleExecutableCode"},
                    "codeExecutionResult": {"$ref": "#/components/schemas/GoogleCodeExecutionResult"},
                    "thought": {"type": "boolean", "description": "Whether the part is a thought from the model."},
                    "thoughtSignature": {"type": "string", "format": "byte", "description": "Opaque signature for the thought so it can be reused in subsequent requests."},
                    "mediaProcessing": {"type": "string", "enum": ["MEDIA_PROCESSING_UNSPECIFIED", "STATIC", "AGENTIC"], "description": "How the model processes this part's media."},
                    "mediaResolution": {"type": "object", "additionalProperties": True, "description": "Media resolution for the input media."},
                    "partMetadata": {"type": "object", "additionalProperties": True, "description": "Custom metadata associated with the part."},
                    "speechMetadata": {"type": "object", "additionalProperties": True, "description": "Metadata applied to text parts to customize speech output."},
                    "videoMetadata": {"type": "object", "additionalProperties": True, "description": "Video metadata for video inputs."},
                    "toolCall": {"type": "object", "additionalProperties": True, "description": "Server-side tool call."},
                    "toolResponse": {"type": "object", "additionalProperties": True, "description": "Output from a server-side tool execution."},
                    "audioTranscription": {"type": "object", "additionalProperties": True, "description": "Audio input or output transcription."},
                },
            },
            "GoogleBlob": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "mimeType": {"type": "string", "description": "IANA MIME type for the inline data."},
                    "data": {"type": "string", "format": "byte", "description": "Base64-encoded binary content."},
                },
            },
            "GoogleFileData": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "mimeType": {"type": "string", "description": "IANA MIME type for the referenced file."},
                    "fileUri": {"type": "string", "description": "Gemini file URI."},
                },
            },
            "GoogleFunctionCall": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "name": {"type": "string", "description": "Function name selected by the model."},
                    "args": {"$ref": "#/components/schemas/ProviderJsonObject"},
                },
            },
            "GoogleFunctionResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "name": {"type": "string", "description": "Function name being answered."},
                    "response": {"$ref": "#/components/schemas/ProviderJsonObject"},
                },
            },
            "GoogleExecutableCode": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "language": {"type": "string", "description": "Programming language of executable code."},
                    "code": {"type": "string", "description": "Code emitted by the model."},
                },
            },
            "GoogleCodeExecutionResult": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "outcome": {"type": "string", "description": "Code execution outcome."},
                    "output": {"type": "string", "description": "Code execution output."},
                },
            },
            "GoogleGenerationConfig": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "candidateCount": {"type": "integer", "description": "Number of response candidates to generate."},
                    "stopSequences": {"type": "array", "items": {"type": "string"}, "description": "Stop sequences for generation."},
                    "maxOutputTokens": {"type": "integer", "description": "Maximum output token count."},
                    "temperature": {"type": "number", "description": "Sampling temperature."},
                    "topP": {"type": "number", "description": "Nucleus sampling probability mass."},
                    "topK": {"type": "integer", "description": "Top-k sampling value."},
                    "responseMimeType": {"type": "string", "description": "Requested response MIME type."},
                    "responseSchema": {"$ref": "#/components/schemas/GoogleSchema"},
                    "responseJsonSchema": {"$ref": "#/components/schemas/ProviderJsonValue"},
                    "responseFormat": {"type": "object", "additionalProperties": True, "description": "Configuration for the response output format."},
                    "thinkingConfig": {"$ref": "#/components/schemas/GoogleThinkingConfig"},
                    "responseModalities": {"type": "array", "items": {"type": "string"}, "description": "Requested response modalities, for example TEXT and IMAGE."},
                    "responseLogprobs": {"type": "boolean", "description": "Export logprobs results in the response."},
                    "logprobs": {"type": "integer", "format": "int32", "description": "Number of top logprobs to return; only valid when `responseLogprobs` is true."},
                    "frequencyPenalty": {"type": "number", "description": "Frequency penalty applied to the next token's logprobs."},
                    "presencePenalty": {"type": "number", "description": "Presence penalty applied to the next token's logprobs."},
                    "seed": {"type": "integer", "format": "int32", "description": "Seed used in decoding."},
                    "mediaResolution": {"type": "string", "enum": ["MEDIA_RESOLUTION_UNSPECIFIED", "MEDIA_RESOLUTION_LOW", "MEDIA_RESOLUTION_MEDIUM", "MEDIA_RESOLUTION_HIGH"], "description": "Media resolution for the request."},
                    "imageConfig": {"type": "object", "additionalProperties": True, "description": "Configuration for image generation."},
                    "speechConfig": {"type": "object", "additionalProperties": True, "description": "Speech generation configuration."},
                    "audioTranscriptionConfig": {"type": "object", "additionalProperties": True, "description": "Audio transcription configuration."},
                    "translationConfig": {"type": "object", "additionalProperties": True, "description": "Translation configuration."},
                    "enableEnhancedCivicAnswers": {"type": "boolean", "description": "Enable enhanced civic answers when the model supports it."},
                    "enableAffectiveDialog": {"type": "boolean", "description": "Detect emotions and adapt responses accordingly."},
                },
            },
            "GoogleThinkingConfig": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "thinkingBudget": {"type": "integer", "description": "Requested thinking token budget."},
                    "includeThoughts": {"type": "boolean", "description": "Whether thought summaries should be included when supported."},
                },
            },
            "GoogleSchema": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "type": {"type": "string", "description": "JSON schema type."},
                    "format": {"type": "string", "description": "JSON schema format."},
                    "description": {"type": "string", "description": "Schema description."},
                    "nullable": {"type": "boolean", "description": "Whether null is accepted."},
                    "enum": {"type": "array", "items": {"type": "string"}, "description": "Allowed string values."},
                    "items": {"$ref": "#/components/schemas/GoogleSchema"},
                    "properties": {"type": "object", "additionalProperties": {"$ref": "#/components/schemas/GoogleSchema"}, "description": "Object property schemas."},
                    "required": {"type": "array", "items": {"type": "string"}, "description": "Required property names."},
                },
            },
            "GoogleTool": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "functionDeclarations": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleFunctionDeclaration"}, "description": "Callable function declarations."},
                    "codeExecution": {"$ref": "#/components/schemas/GoogleCodeExecutionTool"},
                    "googleSearch": {"$ref": "#/components/schemas/GoogleSearchTool"},
                    "googleSearchRetrieval": {"type": "object", "additionalProperties": True, "description": "Retrieval tool powered by Google search."},
                    "urlContext": {"$ref": "#/components/schemas/GoogleUrlContextTool"},
                    "fileSearch": {"type": "object", "additionalProperties": True, "description": "File-search tool backed by a file search store."},
                    "googleMaps": {"type": "object", "additionalProperties": True, "description": "Grounding tool backed by Google Maps."},
                    "computerUse": {"type": "object", "additionalProperties": True, "description": "Computer-use tool."},
                    "mcpServers": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "MCP servers the model may call."},
                },
            },
            "GoogleCodeExecutionTool": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "enabled": {"type": "boolean", "description": "Whether code execution is enabled for the tool."},
                },
                "description": "Google code execution tool configuration.",
            },
            "GoogleSearchTool": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "dynamicRetrievalConfig": {"$ref": "#/components/schemas/GoogleDynamicRetrievalConfig"},
                },
                "description": "Google Search grounding tool configuration.",
            },
            "GoogleDynamicRetrievalConfig": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "mode": {"type": "string", "description": "Dynamic retrieval mode."},
                    "dynamicThreshold": {"type": "number", "description": "Dynamic retrieval confidence threshold."},
                },
                "description": "Dynamic retrieval configuration for Google Search grounding.",
            },
            "GoogleUrlContextTool": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "allowedDomains": {"type": "array", "items": {"type": "string"}, "description": "Domains allowed for URL context retrieval."},
                },
                "description": "Google URL context tool configuration.",
            },
            "GoogleFunctionDeclaration": {
                "type": "object",
                "additionalProperties": True,
                "required": ["name"],
                "properties": {
                    "name": {"type": "string", "description": "Function name."},
                    "description": {"type": "string", "description": "Function description."},
                    "parameters": {"$ref": "#/components/schemas/GoogleSchema"},
                    "response": {"$ref": "#/components/schemas/GoogleSchema"},
                },
            },
            "GoogleToolConfig": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "functionCallingConfig": {"$ref": "#/components/schemas/GoogleFunctionCallingConfig"},
                },
            },
            "GoogleFunctionCallingConfig": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "mode": {"type": "string", "description": "Function calling mode."},
                    "allowedFunctionNames": {"type": "array", "items": {"type": "string"}, "description": "Function names the model may call."},
                },
            },
            "GoogleSafetySetting": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "category": {"type": "string", "description": "Safety harm category."},
                    "threshold": {"type": "string", "description": "Blocking threshold."},
                },
            },
            "GoogleCandidate": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "content": {"$ref": "#/components/schemas/GoogleContent"},
                    "finishReason": {"type": "string", "description": "Reason generation stopped."},
                    "safetyRatings": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleSafetyRating"}, "description": "Safety ratings for the candidate."},
                    "citationMetadata": {"$ref": "#/components/schemas/GoogleCitationMetadata"},
                    "tokenCount": {"type": "integer", "description": "Candidate token count when supplied."},
                    "index": {"type": "integer", "description": "Candidate index."},
                },
            },
            "GoogleCitationMetadata": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "citationSources": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleCitationSource"}, "description": "Citation sources used by the candidate."},
                },
                "description": "Citation metadata returned by Gemini.",
            },
            "GoogleCitationSource": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "startIndex": {"type": "integer", "description": "Start index of the cited span."},
                    "endIndex": {"type": "integer", "description": "End index of the cited span."},
                    "uri": {"type": "string", "description": "Citation URI."},
                    "license": {"type": "string", "description": "Citation license text when returned."},
                },
                "description": "Single citation source returned by Gemini.",
            },
            "GoogleSafetyRating": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "category": {"type": "string", "description": "Safety harm category."},
                    "probability": {"type": "string", "description": "Estimated harm probability."},
                    "blocked": {"type": "boolean", "description": "Whether content was blocked."},
                },
            },
            "GooglePromptFeedback": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "blockReason": {"type": "string", "description": "Reason the prompt was blocked."},
                    "safetyRatings": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleSafetyRating"}, "description": "Prompt safety ratings."},
                },
            },
            "GoogleUsageMetadata": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "promptTokenCount": {"type": "integer", "description": "Input token count."},
                    "candidatesTokenCount": {"type": "integer", "description": "Candidate output token count."},
                    "totalTokenCount": {"type": "integer", "description": "Total token count."},
                    "cachedContentTokenCount": {"type": "integer", "description": "Cached content token count."},
                    "thoughtsTokenCount": {"type": "integer", "description": "Thinking token count."},
                },
            },
            "GoogleEmbedContentRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["content"],
                "properties": {
                    "model": {"type": "string", "description": "Model resource name, `models/{model}`."},
                    "content": {"$ref": "#/components/schemas/GoogleContent"},
                    "taskType": {"type": "string", "enum": ["TASK_TYPE_UNSPECIFIED", "RETRIEVAL_QUERY", "RETRIEVAL_DOCUMENT", "SEMANTIC_SIMILARITY", "CLASSIFICATION", "CLUSTERING", "QUESTION_ANSWERING", "FACT_VERIFICATION", "CODE_RETRIEVAL_QUERY"], "description": "Embedding task type (deprecated in favor of `embedContentConfig.taskType`)."},
                    "title": {"type": "string", "description": "Deprecated: use `embedContentConfig.title` instead."},
                    "outputDimensionality": {"type": "integer", "description": "Deprecated: use `embedContentConfig.outputDimensionality` instead."},
                    "embedContentConfig": {"type": "object", "additionalProperties": True, "description": "Configurations for the embed request."},
                },
            },
            "GoogleEmbedContentResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "embedding": {"$ref": "#/components/schemas/GoogleContentEmbedding"},
                },
            },
            "GoogleBatchEmbedContentsRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["requests"],
                "properties": {
                    "requests": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleEmbedContentRequest"}, "description": "Embedding requests to run as a batch."},
                },
            },
            "GoogleBatchEmbedContentsResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "embeddings": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleContentEmbedding"}, "description": "Embedding vectors in request order."},
                },
            },
            "GoogleContentEmbedding": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "values": {"type": "array", "items": {"type": "number"}, "description": "Embedding vector values."},
                },
            },
            "GoogleCountTokensRequest": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "contents": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleContent"}, "description": "Contents to count."},
                    "generateContentRequest": {"$ref": "#/components/schemas/GoogleGenerateContentRequest"},
                },
            },
            "GoogleCountTokensResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "totalTokens": {"type": "integer", "description": "Total token count."},
                    "cachedContentTokenCount": {"type": "integer", "description": "Cached content token count."},
                },
            },
            "GoogleFileUploadMultipartRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["file"],
                "properties": {
                    "file": {"type": "string", "format": "binary", "description": "Binary file content uploaded to Gemini."},
                    "metadata": {"type": "string", "description": "JSON-encoded Gemini file metadata when required by the upstream upload protocol."},
                },
            },
            "GoogleFileListResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "files": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleFile"}, "description": "Gemini files visible to the provider account."},
                    "nextPageToken": {"type": "string", "description": "Pagination token for the next page."},
                },
            },
            "GoogleFile": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "name": {"type": "string", "description": "Gemini file resource name."},
                    "displayName": {"type": "string", "description": "Human-readable file display name."},
                    "mimeType": {"type": "string", "description": "File MIME type."},
                    "sizeBytes": {"type": "string", "description": "File size in bytes, encoded as a string by the Google API."},
                    "createTime": {"type": "string", "format": "date-time", "description": "Creation timestamp."},
                    "updateTime": {"type": "string", "format": "date-time", "description": "Update timestamp."},
                    "expirationTime": {"type": "string", "format": "date-time", "description": "Expiration timestamp."},
                    "sha256Hash": {"type": "string", "description": "SHA-256 hash for the file."},
                    "uri": {"type": "string", "description": "Gemini file URI."},
                    "state": {"type": "string", "description": "Processing state of the file."},
                    "error": {"$ref": "#/components/schemas/ProviderTaskError"},
                },
            },
            "GoogleCachedContentCreateRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "Google Gemini cached-content creation request (`POST /v1beta/cachedContents`).",
                "properties": {
                    "model": {"type": "string", "description": "Model resource name for the cache, for example `models/gemini-2.5-flash`."},
                    "contents": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleContent"}, "description": "Content to cache."},
                    "tools": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleTool"}, "description": "Tools associated with cached content."},
                    "toolConfig": {"$ref": "#/components/schemas/GoogleToolConfig"},
                    "systemInstruction": {"$ref": "#/components/schemas/GoogleContent"},
                    "displayName": {"type": "string", "description": "Human-readable cached content display name."},
                    "ttl": {"type": "string", "description": "Time-to-live duration for the cache."},
                    "expireTime": {"type": "string", "format": "date-time", "description": "Absolute expiration time for the cache."},
                },
            },
            "GoogleCachedContentListResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "cachedContents": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleCachedContent"}, "description": "Cached content resources."},
                    "nextPageToken": {"type": "string", "description": "Pagination token for the next page."},
                },
            },
            "GoogleCachedContent": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "name": {"type": "string", "description": "Cached content resource name."},
                    "model": {"type": "string", "description": "Model resource name associated with the cache."},
                    "displayName": {"type": "string", "description": "Human-readable cached content display name."},
                    "contents": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleContent"}, "description": "Cached contents."},
                    "tools": {"type": "array", "items": {"$ref": "#/components/schemas/GoogleTool"}, "description": "Cached tool definitions."},
                    "toolConfig": {"$ref": "#/components/schemas/GoogleToolConfig"},
                    "systemInstruction": {"$ref": "#/components/schemas/GoogleContent"},
                    "usageMetadata": {"$ref": "#/components/schemas/GoogleCachedContentUsageMetadata"},
                    "createTime": {"type": "string", "format": "date-time", "description": "Creation timestamp."},
                    "updateTime": {"type": "string", "format": "date-time", "description": "Update timestamp."},
                    "expireTime": {"type": "string", "format": "date-time", "description": "Expiration timestamp."},
                },
            },
            "GoogleCachedContentUsageMetadata": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "totalTokenCount": {"type": "integer", "description": "Total token count stored in the cache."},
                },
            },
            "GoogleEmptyResponse": {
                "type": "object",
                "additionalProperties": False,
                "description": "Empty JSON object returned by Google APIs for successful delete operations.",
                "required": ["object"],
                "properties": {
                    "object": {
                        "type": "string",
                        "enum": ["empty"],
                        "description": "Object marker for an empty successful Google response.",
                    }
                },
            },
        }

    def _anthropic_provider_schemas(self) -> dict[str, Any]:
        message_request_properties = {
            "model": {"type": "string", "description": "Claude model identifier."},
            "messages": {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicMessageParam"}, "description": "Input conversation messages."},
            "max_tokens": {"type": "integer", "minimum": 0, "description": "Maximum number of tokens to generate; `0` pre-warms the prompt cache without generating a response."},
            "system": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicContentBlockParam"}}], "description": "System prompt content."},
            "metadata": {"allOf": [{"$ref": "#/components/schemas/AnthropicMetadata"}], "description": "Request metadata."},
            "stop_sequences": {"type": "array", "items": {"type": "string"}, "description": "Custom stop sequences."},
            "stream": {"type": "boolean", "description": "Whether to stream server-sent events."},
            "temperature": {"type": "number", "description": "Legacy sampling temperature; current Messages documentation moves output-shape controls to `output_config`."},
            "top_k": {"type": "integer", "description": "Legacy top-k sampling value."},
            "top_p": {"type": "number", "description": "Legacy nucleus sampling value."},
            "tools": {"type": "array", "items": {"oneOf": [{"$ref": "#/components/schemas/AnthropicTool"}, {"$ref": "#/components/schemas/AnthropicServerTool"}]}, "description": "Tool definitions available to Claude: custom client tools or server tools."},
            "tool_choice": {"$ref": "#/components/schemas/AnthropicToolChoice"},
            "thinking": {"$ref": "#/components/schemas/AnthropicThinkingConfig"},
            "cache_control": {"allOf": [{"$ref": "#/components/schemas/AnthropicCacheControl"}], "description": "Top-level cache control marker applied to the last cacheable block."},
            "container": {"allOf": [{"$ref": "#/components/schemas/AnthropicContainer"}], "description": "Container identifier and skills reused across requests."},
            "diagnostics": {"allOf": [{"$ref": "#/components/schemas/AnthropicDiagnostics"}], "description": "Request-level diagnostics for prompt-cache divergence."},
            "inference_geo": {"type": "string", "description": "Geographic region for inference; defaults to the workspace `default_inference_geo`."},
            "output_config": {"allOf": [{"$ref": "#/components/schemas/AnthropicOutputConfig"}], "description": "Output configuration such as effort and JSON output format."},
            "service_tier": {"type": "string", "enum": ["auto", "standard_only"], "description": "Priority or standard capacity for this request."},
            "speed": {"type": "string", "enum": ["standard", "fast"], "description": "Inference speed mode; `fast` raises output tokens per second."},
        }
        return {
            "AnthropicMessageCreateRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "messages", "max_tokens"],
                "properties": message_request_properties,
            },
            "AnthropicCountMessageTokensRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "messages"],
                "description": "Anthropic token-counting request (`POST /v1/messages/count_tokens`). The vendor accepts the conversation, system prompt, tools, and thinking configuration, but not the generation controls.",
                "properties": {
                    key: value
                    for key, value in message_request_properties.items()
                    if key
                    in {
                        "model",
                        "messages",
                        "cache_control",
                        "output_config",
                        "speed",
                        "system",
                        "thinking",
                        "tool_choice",
                        "tools",
                    }
                },
            },
            "AnthropicMessageParam": {
                "type": "object",
                "additionalProperties": True,
                "required": ["role", "content"],
                "properties": {
                    "role": {"type": "string", "enum": ["user", "assistant"], "description": "Message role."},
                    "content": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicContentBlockParam"}}], "description": "Message content."},
                },
            },
            "AnthropicContentBlockParam": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "description": "Anthropic content block (union member of `ContentBlockParam`).",
                "properties": {
                    "type": {"type": "string", "enum": ["text", "image", "document", "tool_use", "tool_result", "thinking", "redacted_thinking", "server_tool_use", "web_search_tool_result", "web_fetch_tool_result", "code_execution_tool_result", "bash_code_execution_tool_result", "text_editor_code_execution_tool_result", "tool_search_tool_result", "search_result", "container_upload"], "description": "Content block type."},
                    "text": {"type": "string", "description": "Text content for text blocks."},
                    "source": {"$ref": "#/components/schemas/AnthropicContentSource"},
                    "id": {"type": "string", "description": "Tool use identifier."},
                    "name": {"type": "string", "description": "Tool name."},
                    "input": {"$ref": "#/components/schemas/AnthropicToolInput"},
                    "content": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicContentBlockParam"}}], "description": "Nested tool result content."},
                    "tool_use_id": {"type": "string", "description": "Tool use identifier answered by a tool result."},
                    "cache_control": {"$ref": "#/components/schemas/AnthropicCacheControl"},
                    "citations": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Citations attached to a text or document block."},
                    "thinking": {"type": "string", "description": "Thinking text for thinking blocks."},
                    "signature": {"type": "string", "description": "Opaque signature for a thinking block."},
                    "data": {"type": "string", "description": "Opaque encrypted payload for redacted thinking blocks."},
                    "is_error": {"type": "boolean", "description": "Whether a tool result represents an error."},
                    "caller": {"type": "object", "additionalProperties": True, "description": "Tool invocation caller (`direct` or a server tool caller)."},
                    "toolset_name": {"type": "string", "description": "Toolset family a tool-use member belongs to."},
                    "title": {"type": "string", "description": "Document title."},
                    "context": {"type": "string", "description": "Document context."},
                },
            },
            "AnthropicToolInput": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "description": "JSON input object supplied to or returned from an Anthropic tool use.",
            },
            "AnthropicContentSource": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "properties": {
                    "type": {"type": "string", "description": "Source type, such as base64, url, file, or text."},
                    "media_type": {"type": "string", "description": "Media type of the source payload."},
                    "data": {"type": "string", "description": "Base64 or text source payload."},
                    "url": {"type": "string", "description": "URL source."},
                    "file_id": {"type": "string", "description": "Anthropic file identifier."},
                },
            },
            "AnthropicTool": {
                "type": "object",
                "additionalProperties": True,
                "required": ["name", "input_schema"],
                "description": "Anthropic custom client tool definition (the `Tool` member of `ToolUnion`).",
                "properties": {
                    "name": {"type": "string", "minLength": 1, "maxLength": 128, "pattern": "^[a-zA-Z0-9_-]{1,128}$", "description": "Tool name as it appears in `tool_use` blocks."},
                    "description": {"type": "string", "description": "Tool description."},
                    "input_schema": {"$ref": "#/components/schemas/ProviderJsonSchema"},
                    "type": {"type": "string", "enum": ["custom"], "description": "Tool type; omit or set `custom` for client tools."},
                    "cache_control": {"$ref": "#/components/schemas/AnthropicCacheControl"},
                    "allowed_callers": {"type": "array", "items": {"type": "string", "enum": ["direct", "code_execution_20250825", "code_execution_20260120", "code_execution_20260521"]}, "description": "Callers allowed to invoke the tool."},
                    "defer_loading": {"type": "boolean", "description": "Load the tool lazily via `tool_reference` instead of the initial system prompt."},
                    "eager_input_streaming": {"type": "boolean", "description": "Stream tool input incrementally while it is generated."},
                    "input_examples": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Example inputs used for tool-use training hints."},
                    "strict": {"type": "boolean", "description": "Guarantee schema validation on tool names and inputs."},
                },
            },
            "AnthropicServerTool": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type", "name"],
                "description": "Anthropic server tool definition (bash, text editor, web search, or tool search).",
                "properties": {
                    "type": {"type": "string", "enum": ["bash_20250124", "text_editor_20250124", "text_editor_20250429", "text_editor_20250728", "web_search_20250305", "tool_search_tool_regex"], "description": "Server tool version id."},
                    "name": {"type": "string", "enum": ["bash", "str_replace_editor", "str_replace_based_edit_tool", "web_search", "tool_search_tool_regex"], "description": "Server tool name."},
                    "allowed_callers": {"type": "array", "items": {"type": "string", "enum": ["direct", "code_execution_20250825", "code_execution_20260120", "code_execution_20260521"]}, "description": "Callers allowed to invoke the tool."},
                    "cache_control": {"$ref": "#/components/schemas/AnthropicCacheControl"},
                    "defer_loading": {"type": "boolean", "description": "Load the tool lazily via `tool_reference`."},
                    "strict": {"type": "boolean", "description": "Guarantee schema validation on tool names and inputs."},
                    "max_uses": {"type": "integer", "minimum": 1, "description": "Maximum number of times the tool can be used in the request."},
                    "allowed_domains": {"type": "array", "items": {"type": "string"}, "description": "Only include results from these domains; mutually exclusive with `blocked_domains`."},
                    "blocked_domains": {"type": "array", "items": {"type": "string"}, "description": "Never include results from these domains; mutually exclusive with `allowed_domains`."},
                    "user_location": {"type": "object", "additionalProperties": True, "description": "Approximate user location for search results.", "properties": {
                        "type": {"type": "string", "enum": ["approximate"], "description": "Location type."},
                        "city": {"type": "string", "minLength": 1, "maxLength": 255, "description": "City of the user."},
                        "country": {"type": "string", "minLength": 2, "maxLength": 2, "description": "Two-letter ISO country code."},
                        "region": {"type": "string", "description": "Region of the user."},
                        "timezone": {"type": "string", "description": "IANA timezone of the user."},
                    }},
                    "max_characters": {"type": "integer", "minimum": 1, "description": "Maximum characters displayed when viewing a file (text editor)."},
                    "display_width_px": {"type": "integer", "description": "Display width in pixels (computer use)."},
                    "display_height_px": {"type": "integer", "description": "Display height in pixels (computer use)."},
                    "display_number": {"type": "integer", "description": "Display number (computer use)."},
                },
            },
            "AnthropicToolChoice": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "properties": {
                    "type": {"type": "string", "enum": ["auto", "any", "tool", "none"], "description": "How the model should use the provided tools."},
                    "name": {"type": "string", "description": "Tool name when forcing a specific tool."},
                    "disable_parallel_tool_use": {"type": "boolean", "default": False, "description": "Emit at most one tool use (or exactly one for `any`/`tool`)."},
                },
            },
            "AnthropicThinkingConfig": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "properties": {
                    "type": {"type": "string", "enum": ["enabled", "disabled", "between_tools", "adaptive"], "description": "Thinking mode."},
                    "budget_tokens": {"type": "integer", "minimum": 1024, "description": "Thinking token budget; must be at least 1024 and less than `max_tokens`."},
                    "display": {"type": "string", "enum": ["summarized", "omitted"], "description": "How thinking content appears in the response when the mode is `adaptive`."},
                },
            },
            "AnthropicCacheControl": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "description": "Anthropic prompt-cache breakpoint.",
                "properties": {
                    "type": {"type": "string", "enum": ["ephemeral"], "description": "Cache control type."},
                    "ttl": {"type": "string", "enum": ["5m", "1h"], "default": "5m", "description": "Cache breakpoint time-to-live."},
                },
            },
            "AnthropicContainer": {
                "type": "object",
                "additionalProperties": True,
                "description": "Anthropic container selection and skills.",
                "properties": {
                    "id": {"type": "string", "description": "Container id."},
                    "skills": {"type": "array", "maxItems": 20, "items": {"$ref": "#/components/schemas/AnthropicSkill"}, "description": "Skills to load in the container."},
                },
            },
            "AnthropicSkill": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type", "skill_id"],
                "description": "One skill loaded into an Anthropic container.",
                "properties": {
                    "type": {"type": "string", "enum": ["anthropic", "custom"], "description": "Built-in or user-defined skill."},
                    "skill_id": {"type": "string", "minLength": 1, "maxLength": 64, "description": "Skill id."},
                    "version": {"type": "string", "minLength": 1, "maxLength": 64, "description": "Skill version or `latest`."},
                },
            },
            "AnthropicDiagnostics": {
                "type": "object",
                "additionalProperties": True,
                "description": "Anthropic request diagnostics.",
                "properties": {
                    "previous_message_id": {"type": "string", "maxLength": 256, "description": "Previous `msg_...` id used to explain prompt-cache divergence."},
                },
            },
            "AnthropicOutputConfig": {
                "type": "object",
                "additionalProperties": True,
                "description": "Anthropic output configuration.",
                "properties": {
                    "effort": {"type": "string", "enum": ["low", "medium", "high", "xhigh", "max"], "description": "Reasoning effort level."},
                    "format": {"allOf": [{"$ref": "#/components/schemas/AnthropicOutputFormat"}], "description": "Structured output format."},
                },
            },
            "AnthropicOutputFormat": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type", "schema"],
                "description": "Anthropic JSON output format.",
                "properties": {
                    "type": {"type": "string", "enum": ["json_schema"], "description": "Output format type."},
                    "schema": {"$ref": "#/components/schemas/ProviderJsonSchema"},
                },
            },
            "AnthropicMetadata": {
                "type": "object",
                "additionalProperties": True,
                "description": "Anthropic request metadata.",
                "properties": {
                    "user_id": {"type": "string", "description": "Opaque end-user identifier."},
                },
            },
            "AnthropicMessage": {
                "type": "object",
                "additionalProperties": True,
                "required": ["id", "type", "role", "content", "model", "stop_reason", "usage"],
                "properties": {
                    "id": {"type": "string", "description": "Anthropic message identifier."},
                    "type": {"type": "string", "enum": ["message"], "description": "Object type, always message."},
                    "role": {"type": "string", "enum": ["assistant"], "description": "Role of the generated message."},
                    "content": {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicContentBlock"}, "description": "Generated content blocks."},
                    "model": {"type": "string", "description": "Claude model used for generation."},
                    "stop_reason": {"type": "string", "nullable": True, "description": "Reason generation stopped."},
                    "stop_sequence": {"type": "string", "nullable": True, "description": "Stop sequence that ended generation."},
                    "usage": {"$ref": "#/components/schemas/AnthropicUsage"},
                },
            },
            "AnthropicContentBlock": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "properties": {
                    "type": {"type": "string", "description": "Output content block type."},
                    "text": {"type": "string", "description": "Text output."},
                    "id": {"type": "string", "description": "Tool use identifier."},
                    "name": {"type": "string", "description": "Tool name."},
                    "input": {"$ref": "#/components/schemas/AnthropicToolInput"},
                },
            },
            "AnthropicUsage": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "input_tokens": {"type": "integer", "description": "Input token count."},
                    "output_tokens": {"type": "integer", "description": "Output token count."},
                    "cache_creation_input_tokens": {"type": "integer", "description": "Input tokens written to cache."},
                    "cache_read_input_tokens": {"type": "integer", "description": "Input tokens read from cache."},
                },
            },
            "AnthropicCountMessageTokensResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["input_tokens"],
                "properties": {
                    "input_tokens": {"type": "integer", "description": "Total input token count."},
                },
            },
            "AnthropicMessageBatchCreateRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["requests"],
                "properties": {
                    "requests": {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicMessageBatchRequest"}, "description": "Message requests to execute as a batch."},
                },
            },
            "AnthropicMessageBatchRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["custom_id", "params"],
                "properties": {
                    "custom_id": {"type": "string", "description": "Caller-provided request identifier."},
                    "params": {"$ref": "#/components/schemas/AnthropicMessageCreateRequest"},
                },
            },
            "AnthropicMessageBatchListResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["data"],
                "properties": {
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicMessageBatch"}, "description": "Message batch objects."},
                    "has_more": {"type": "boolean", "description": "Whether more results are available."},
                    "first_id": {"type": "string", "nullable": True, "description": "First object identifier in the page."},
                    "last_id": {"type": "string", "nullable": True, "description": "Last object identifier in the page."},
                },
            },
            "AnthropicMessageBatch": {
                "type": "object",
                "additionalProperties": True,
                "required": ["id", "type", "processing_status", "request_counts"],
                "properties": {
                    "id": {"type": "string", "description": "Message batch identifier."},
                    "type": {"type": "string", "enum": ["message_batch"], "description": "Object type, always message_batch."},
                    "processing_status": {"type": "string", "description": "Batch processing status."},
                    "request_counts": {"$ref": "#/components/schemas/AnthropicMessageBatchRequestCounts"},
                    "ended_at": {"type": "string", "format": "date-time", "nullable": True, "description": "Time the batch ended."},
                    "created_at": {"type": "string", "format": "date-time", "description": "Time the batch was created."},
                    "expires_at": {"type": "string", "format": "date-time", "description": "Time the batch expires."},
                    "cancel_initiated_at": {"type": "string", "format": "date-time", "nullable": True, "description": "Time cancellation began."},
                    "results_url": {"type": "string", "nullable": True, "description": "URL for batch results when available."},
                },
            },
            "AnthropicMessageBatchRequestCounts": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "processing": {"type": "integer", "description": "Requests still processing."},
                    "succeeded": {"type": "integer", "description": "Requests that succeeded."},
                    "errored": {"type": "integer", "description": "Requests that errored."},
                    "canceled": {"type": "integer", "description": "Requests that were canceled."},
                    "expired": {"type": "integer", "description": "Requests that expired."},
                },
            },
            "AnthropicFileUploadMultipartRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["file"],
                "properties": {
                    "file": {"type": "string", "format": "binary", "description": "File bytes uploaded to Anthropic."},
                },
            },
            "AnthropicFileListResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["data"],
                "properties": {
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/AnthropicFile"}, "description": "Anthropic file objects."},
                    "has_more": {"type": "boolean", "description": "Whether more results are available."},
                    "first_id": {"type": "string", "nullable": True, "description": "First object identifier in the page."},
                    "last_id": {"type": "string", "nullable": True, "description": "Last object identifier in the page."},
                },
            },
            "AnthropicFile": {
                "type": "object",
                "additionalProperties": True,
                "required": ["id", "type", "filename", "mime_type", "size_bytes", "created_at"],
                "properties": {
                    "id": {"type": "string", "description": "Anthropic file identifier."},
                    "type": {"type": "string", "enum": ["file"], "description": "Object type, always file."},
                    "filename": {"type": "string", "description": "Uploaded filename."},
                    "mime_type": {"type": "string", "description": "File MIME type."},
                    "size_bytes": {"type": "integer", "format": "int64", "description": "File size in bytes."},
                    "created_at": {"type": "string", "format": "date-time", "description": "Creation timestamp."},
                    "downloadable": {"type": "boolean", "description": "Whether file content can be downloaded."},
                },
            },
            "AnthropicDeleteResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "id": {"type": "string", "description": "Deleted object identifier."},
                    "type": {"type": "string", "description": "Deleted object type."},
                    "deleted": {"type": "boolean", "description": "Whether the object was deleted."},
                },
            },
        }

    def _media_provider_schemas(self) -> dict[str, Any]:
        video_task_properties = {
            "task_id": {"type": "string", "description": "Provider video generation task identifier."},
            "id": {"type": "string", "description": "Provider task or video identifier."},
            "status": {"type": "string", "description": "Task status."},
            "state": {"type": "string", "description": "Provider task state."},
            "model": {"type": "string", "description": "Model used for generation."},
            "prompt": {"type": "string", "description": "Prompt used for generation."},
            "videos": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderGeneratedMedia"}, "description": "Generated video assets."},
            "error": {"$ref": "#/components/schemas/ProviderTaskError"},
            "created_at": {"type": "string", "description": "Task creation timestamp."},
            "updated_at": {"type": "string", "description": "Task update timestamp."},
        }
        return {
            "StabilityAudioRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "description": "Stability AI Stable Audio text-to-audio request, sent as multipart/form-data.",
                "properties": {
                    "prompt": {"type": "string", "description": "What the output audio should be: instruments, mood, style, and genre."},
                    "model": {"type": "string", "enum": ["stable-audio-2", "stable-audio-2.5"], "default": "stable-audio-2", "description": "Audio model variant; selects music versus sound-effect quality tiers."},
                    "duration": {"type": "number", "minimum": 1, "maximum": 190, "default": 190, "description": "Output duration in seconds, 1 to 190."},
                    "seed": {"type": "integer", "description": "Seed for reproducible output; omit or 0 for a random seed."},
                    "steps": {"type": "integer", "description": "Diffusion steps; higher favors quality over speed."},
                    "cfg_scale": {"type": "number", "description": "Classifier-free guidance scale."},
                    "output_format": {"type": "string", "enum": ["mp3", "wav"], "default": "mp3", "description": "Requested output audio format."},
                },
            },
            "BytedanceSpeechRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["req_params"],
                "description": "ByteDance Seed TTS 2.0 request (`POST /api/v3/tts/unidirectional`). The vendor nests every synthesis field under `req_params`.",
                "properties": {
                    "req_params": {"$ref": "#/components/schemas/BytedanceTtsRequestParams"},
                },
            },
            "BytedanceTtsRequestParams": {
                "type": "object",
                "additionalProperties": True,
                "required": ["text", "speaker", "audio_params"],
                "description": "ByteDance Seed TTS synthesis parameters.",
                "properties": {
                    "text": {"type": "string", "description": "Text to synthesize."},
                    "speaker": {"type": "string", "description": "Seed TTS voice id from the console voice library."},
                    "model": {"type": "string", "description": "Model version, default `seed-tts-2.0-standard`; required when `speaker` is a cloned voice."},
                    "ssml": {"type": "string", "description": "SSML markup; only Chinese and English voices support it."},
                    "audio_params": {"$ref": "#/components/schemas/BytedanceTtsAudioParams"},
                    "additions": {"type": "string", "description": "JSON-encoded optional settings such as `pronunciation_dict`, `tone`, or `explicit_language`."},
                    "pronunciation_dict": {"type": "object", "additionalProperties": True, "description": "Pronunciation dictionary that corrects how specific words are read."},
                    "tone": {"type": "array", "items": {"type": "string"}, "description": "Pronunciation rules, for example `北京/(bei3)(jing1)`."},
                },
            },
            "BytedanceTtsAudioParams": {
                "type": "object",
                "additionalProperties": True,
                "required": ["format", "sample_rate"],
                "description": "ByteDance TTS output audio parameters.",
                "properties": {
                    "format": {"type": "string", "enum": ["mp3", "pcm", "ogg_opus", "wav"], "default": "mp3", "description": "Output audio format."},
                    "sample_rate": {"type": "integer", "description": "Output sample rate in Hz, for example 24000."},
                    "speech_rate": {"type": "integer", "description": "Speech rate relative to the default."},
                    "loudness_rate": {"type": "integer", "description": "Volume relative to the default."},
                },
            },
            "BytedanceSpeechChunk": {
                "type": "object",
                "additionalProperties": True,
                "description": "One streamed Seed TTS frame. The vendor answers NDJSON frames carrying base64 `data`; the final frame has `code` 20000000.",
                "properties": {
                    "code": {"type": "integer", "description": "Frame status code; 20000000 marks the final frame."},
                    "message": {"type": "string", "description": "Frame status message."},
                    "data": {"type": "string", "description": "Base64 audio payload of this frame."},
                    "sequence": {"type": "integer", "description": "Frame sequence number."},
                },
            },
            "KlingSoundGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt", "duration"],
                "description": "Kling text-to-sound-effect request.",
                "properties": {
                    "prompt": {"type": "string", "description": "Description of the sound effect to generate."},
                    "duration": {"type": "number", "description": "Generated duration in seconds, 3.0 to 10.0."},
                    "external_task_id": {"type": "string", "description": "Caller-supplied task id, unique per account."},
                    "callback_url": {"type": "string", "description": "Callback URL notified when the task changes state."},
                },
            },
            "KlingVideoToAudioRequest": {
                "type": "object",
                "additionalProperties": True,
                "description": "Kling video-to-sound-effect request (`POST /v1/audio/video-to-audio`). Supply `video_id` or `video_url`.",
                "properties": {
                    "video_id": {"type": "string", "description": "Id of a video generated by Kling."},
                    "video_url": {"type": "string", "description": "Public URL of an uploaded video."},
                    "sound_effect_prompt": {"type": "string", "description": "Prompt steering the generated sound effect."},
                    "bgm_prompt": {"type": "string", "description": "Prompt steering the generated background music."},
                    "asmr_mode": {"type": "boolean", "default": False, "description": "Enable ASMR mode to enrich detailed sound effects."},
                    "external_task_id": {"type": "string", "description": "Caller-supplied task id, unique per account."},
                    "callback_url": {"type": "string", "description": "Callback URL notified when the task changes state."},
                },
            },
            "ViduTextToAudioRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "prompt"],
                "description": "Vidu text-to-audio request (`POST /ent/v2/text2audio`).",
                "properties": {
                    "model": {"type": "string", "description": "Vidu audio model name, for example `audio1.0`."},
                    "prompt": {"type": "string", "maxLength": 1500, "description": "Text prompt describing the audio to generate."},
                    "duration": {"type": "number", "minimum": 2, "maximum": 10, "default": 10, "description": "Audio duration in seconds."},
                    "seed": {"type": "integer", "description": "Optional deterministic seed."},
                    "bgm": {"type": "boolean", "description": "Whether to add generated background music."},
                    "off_peak": {"type": "boolean", "description": "Off-peak generation at a lower price."},
                    "payload": {"type": "string", "maxLength": 1048576, "description": "Opaque payload forwarded to Vidu."},
                    "callback_url": {"type": "string", "description": "Callback URL notified when the task changes state."},
                },
            },
            "ViduTimingToAudioRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "timing_prompts"],
                "description": "Vidu timing-to-audio request (`POST /ent/v2/timing2audio`).",
                "properties": {
                    "model": {"type": "string", "description": "Vidu audio model name, for example `audio1.0`."},
                    "timing_prompts": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Timed sound-effect events with `prompt`, `from`, and `to`."},
                    "duration": {"type": "number", "minimum": 2, "maximum": 10, "default": 10, "description": "Audio duration in seconds."},
                    "seed": {"type": "integer", "description": "Optional deterministic seed."},
                    "bgm": {"type": "boolean", "description": "Whether to add generated background music."},
                    "off_peak": {"type": "boolean", "description": "Off-peak generation at a lower price."},
                    "payload": {"type": "string", "maxLength": 1048576, "description": "Opaque payload forwarded to Vidu."},
                    "callback_url": {"type": "string", "description": "Callback URL notified when the task changes state."},
                },
            },
            "KlingAudioTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Kling sound-effect task (text-to-audio / video-to-audio) and its status.",
                "properties": {
                    "code": {"type": "integer", "description": "Kling business status code; 0 means accepted."},
                    "message": {"type": "string", "description": "Kling status message."},
                    "request_id": {"type": "string", "description": "Kling request identifier."},
                    "data": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "Task envelope: task_id, task_status, task_status_msg, task_info, created_at, updated_at.",
                    },
                },
            },
            "ViduAudioGenerationTask": {"type": "object", "additionalProperties": True, "properties": {
                "task_id": {"type": "string", "description": "Vidu audio task identifier."},
                "state": {"type": "string", "enum": ["created", "queueing", "processing", "success", "failed"], "description": "Vidu task state."},
                "model": {"type": "string", "description": "Vidu audio model used by the task."},
                "prompt": {"type": "string", "description": "Prompt echoed back by Vidu."},
                "duration": {"type": "integer", "description": "Requested duration echoed back by Vidu."},
                "seed": {"type": "integer", "description": "Seed used by Vidu."},
                "credits": {"type": "integer", "description": "Credits consumed by the task."},
                "err_code": {"type": "string", "description": "Vidu error code when the task failed."},
                "created_at": {"type": "string", "description": "Task creation timestamp."},
                "creations": {"type": "array", "items": {"$ref": "#/components/schemas/ViduCreation"}, "description": "Generated audio records when included by Vidu."},
            }},
            "AlibabaSpeechRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "input"],
                "description": "Alibaba DashScope Qwen-Audio-TTS / CosyVoice speech synthesis request.",
                "properties": {
                    "model": {"type": "string", "description": "TTS model id, for example qwen3-tts-flash or cosyvoice-v2."},
                    "input": {"$ref": "#/components/schemas/AlibabaSpeechInput"},
                    "parameters": {"type": "object", "additionalProperties": True, "description": "DashScope synthesis parameters such as rate, pitch, volume, format, and sample_rate."},
                },
            },
            "AlibabaSpeechInput": {
                "type": "object",
                "additionalProperties": True,
                "required": ["text", "voice"],
                "description": "DashScope TTS input envelope.",
                "properties": {
                    "text": {"type": "string", "description": "Text to synthesize; Qwen-TTS accepts up to 600 characters for non-Qwen3 models."},
                    "voice": {"type": "string", "description": "System voice name, for example Cherry."},
                    "language_type": {"type": "string", "enum": ["Auto", "Chinese", "English", "German", "Italian", "Portuguese", "Spanish", "Japanese", "Korean", "French", "Russian"], "description": "Language of the input text; defaults to Auto."},
                    "instructions": {"type": "string", "description": "Instruction-control prompt for Qwen3-TTS-Instruct models; up to 1600 tokens."},
                    "optimize_instructions": {"type": "boolean", "default": False, "description": "Rewrite `instructions` for more natural speech; requires `instructions`."},
                },
            },
            "AlibabaSpeechResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Alibaba DashScope speech synthesis response carrying the generated audio URL.",
                "properties": {
                    "request_id": {"type": "string", "description": "DashScope request identifier."},
                    "output": {"type": "object", "additionalProperties": True, "description": "Output envelope carrying audio.url (valid for 24 hours) and finish_reason."},
                    "usage": {"type": "object", "additionalProperties": True, "description": "DashScope usage block carrying the billed character count."},
                    "code": {"type": "string", "description": "DashScope business error code when the synthesis failed."},
                    "message": {"type": "string", "description": "DashScope business error message when the synthesis failed."},
                },
            },
            "AlibabaImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "input"],
                "description": "Alibaba DashScope Wanx image generation request (`POST /api/v1/services/aigc/text2image/image-synthesis`).",
                "properties": {
                    "model": {"type": "string", "description": "Wanx image model id, for example wan2.5-t2i-preview or wan2.2-t2i-flash."},
                    "input": {
                        "type": "object",
                        "additionalProperties": True,
                        "required": ["prompt"],
                        "description": "DashScope input envelope.",
                        "properties": {
                            "prompt": {"type": "string", "description": "Positive prompt describing the expected image content, style, and composition."},
                            "negative_prompt": {"type": "string", "description": "Negative prompt describing content that must not appear; at most 500 characters."},
                        },
                    },
                    "parameters": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "DashScope image processing parameters.",
                        "properties": {
                            "size": {"type": "string", "description": "Output resolution written as `<width>*<height>`, for example `1280*1280`. Bounds depend on the model version."},
                            "n": {"type": "integer", "minimum": 1, "maximum": 4, "default": 4, "description": "Number of images in [1, 4]; the request is billed per generated image."},
                            "prompt_extend": {"type": "boolean", "default": True, "description": "When true the vendor rewrites the prompt with a large model before generation."},
                            "watermark": {"type": "boolean", "default": False, "description": "When true the vendor adds its AI-generated watermark."},
                            "seed": {"type": "integer", "minimum": 0, "maximum": 2147483647, "description": "Random seed in [0, 2147483647]; omit to let the vendor pick one."},
                        },
                    },
                },
            },
            "AlibabaImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Alibaba DashScope Wanx image task submission acknowledgement.",
                "properties": {
                    "request_id": {"type": "string", "description": "DashScope request identifier."},
                    "output": {"allOf": [{"$ref": "#/components/schemas/AlibabaAsyncTask"}], "description": "Submitted asynchronous task record."},
                    "usage": {"allOf": [{"$ref": "#/components/schemas/AlibabaTaskUsage"}], "description": "DashScope usage block carrying the generated image count."},
                    "code": {"type": "string", "description": "DashScope business error code when the submission failed."},
                    "message": {"type": "string", "description": "DashScope business error message when the submission failed."},
                },
            },
            "AlibabaVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "input"],
                "description": "Alibaba DashScope Wan and HappyWan video generation request (`POST /api/v1/services/aigc/video-generation/video-synthesis`).",
                "properties": {
                    "model": {"type": "string", "description": "Alibaba video model id: Wan models such as wan2.7-t2v-2026-06-12, wan2.6-i2v, or wan2.6-r2v; HappyWan models `happywan` (standard), `happywan-prime` (faster, same capability), or `happywan-prime-us`."},
                    "input": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "DashScope input envelope. Wan uses `prompt` with `img_url` for image-to-video or reference URLs for reference-to-video; HappyWan accepts `prompt` and/or `media` and addresses media as `图1`, `视频1`, `音频1` in array order.",
                        "properties": {
                            "prompt": {"type": "string", "description": "Text prompt. Wan: required for text-to-video, optional for image-to-video. HappyWan: optional but at least one of `prompt` and `media` is required; at most 25000 characters and references media as `图1`, `视频1`, `音频1`."},
                            "negative_prompt": {"type": "string", "description": "Negative prompt; at most 500 characters."},
                            "img_url": {"type": "string", "description": "First-frame image URL, OSS temporary URL, or `data:<mime>;base64,<data>` payload; required for Wan image-to-video."},
                            "audio_url": {"type": "string", "description": "Optional audio URL used as the soundtrack; wav or mp3, 2 to 30 seconds, at most 15 MB."},
                            "template": {"type": "string", "description": "Optional video-effect template name; when set, `prompt` is ignored."},
                            "media": {
                                "type": "array",
                                "items": {"$ref": "#/components/schemas/AlibabaVideoMedia"},
                                "description": "HappyWan media inputs. At most one `first_frame`, one `last_frame`, 50 `reference_image`, 10 `reference_video` (45 seconds combined), and 10 `reference_audio` (45 seconds combined). Frame media cannot be combined with reference media in the same request.",
                            },
                        },
                    },
                    "parameters": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "DashScope video processing parameters.",
                        "properties": {
                            "reference_task_type": {"type": "string", "enum": ["auto", "reference", "edit", "extend"], "default": "auto", "description": "HappyWan task type: `auto` infers from the media (required for text-to-video and image-to-video), `reference` composes reference media, `edit` edits the input video and requires `ratio=adaptive` with `duration=-1`, and `extend` extends the input video and requires `ratio=adaptive` with only `reference_video` media."},
                            "resolution": {"type": "string", "enum": ["480P", "720P", "1080P"], "description": "Resolution tier; HappyWan defaults to `1080P` and the allowed tiers depend on the model version."},
                            "ratio": {"type": "string", "enum": ["adaptive", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"], "description": "Output aspect ratio. HappyWan defaults to `adaptive` and requires `adaptive` for edit and extend tasks; Wan text-to-video uses fixed ratios and image-to-video keeps the input image ratio."},
                            "duration": {"type": "integer", "minimum": -1, "maximum": 45, "default": -1, "description": "Output duration in seconds. HappyWan accepts `-1` (intelligent duration inferred from `prompt` and media) or an integer in [2, 45]; edit tasks require `-1`. Wan models allow [2, 15] seconds."},
                            "audio": {"type": "boolean", "default": True, "description": "HappyWan only: when true the generated video contains audio; disabling the audio track does not change the price."},
                            "return_last_frame": {"type": "boolean", "default": False, "description": "HappyWan only: when true the vendor also returns a watermark-free JPEG of the generated video's last frame."},
                            "output_format": {"type": "string", "enum": ["mp4", "mov"], "default": "mp4", "description": "HappyWan output container format."},
                            "prompt_extend": {"type": "boolean", "default": True, "description": "When true the vendor rewrites the prompt with a large model before generation."},
                            "watermark": {"type": "boolean", "default": False, "description": "When true the vendor adds its AI-generated watermark."},
                            "seed": {"type": "integer", "minimum": 0, "maximum": 2147483647, "description": "Random seed in [0, 2147483647]; omit to let the vendor pick one."},
                        },
                    },
                },
            },
            "AlibabaVideoMedia": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type", "url"],
                "description": "HappyWan media entry. Reference media are counted per type in array order, so the first `reference_image` is `图1`, the first `reference_video` is `视频1`, and the first `reference_audio` is `音频1`.",
                "properties": {
                    "type": {"type": "string", "enum": ["first_frame", "last_frame", "reference_image", "reference_video", "reference_audio"], "description": "Media kind: `first_frame`/`last_frame` (one image each), `reference_image` (up to 50), `reference_video` (up to 10, 45 seconds combined), or `reference_audio` (up to 10, 45 seconds combined)."},
                    "url": {"type": "string", "description": "Public HTTP(S) URL, OSS temporary URL, or `data:<mime>;base64,<data>` payload. Images are at most 30 MB, videos at most 200 MB (mp4/mov, 2 to 45 seconds each), and audio at most 15 MB (wav/mp3, 2 to 45 seconds each)."},
                },
            },
            "AlibabaVideoGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Alibaba DashScope asynchronous video task submission acknowledgement.",
                "properties": {
                    "request_id": {"type": "string", "description": "DashScope request identifier."},
                    "output": {"allOf": [{"$ref": "#/components/schemas/AlibabaAsyncTask"}], "description": "Submitted asynchronous task record."},
                    "usage": {"allOf": [{"$ref": "#/components/schemas/AlibabaTaskUsage"}], "description": "DashScope usage block for the submitted task."},
                    "code": {"type": "string", "description": "DashScope business error code when the submission failed."},
                    "message": {"type": "string", "description": "DashScope business error message when the submission failed."},
                },
            },
            "AlibabaVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Alibaba DashScope asynchronous task status and its generated video.",
                "properties": {
                    "request_id": {"type": "string", "description": "DashScope request identifier."},
                    "output": {"allOf": [{"$ref": "#/components/schemas/AlibabaAsyncTask"}], "description": "Current asynchronous task record."},
                    "usage": {"allOf": [{"$ref": "#/components/schemas/AlibabaTaskUsage"}], "description": "Usage counters returned once the task succeeds."},
                },
            },
            "AlibabaAsyncTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "DashScope asynchronous task record shared by task submission and task polling.",
                "properties": {
                    "task_id": {"type": "string", "description": "DashScope asynchronous task identifier, valid for 24 hours."},
                    "task_status": {
                        "type": "string",
                        "enum": ["PENDING", "RUNNING", "SUCCEEDED", "FAILED", "CANCELED", "UNKNOWN"],
                        "description": "Task status.",
                    },
                    "submit_time": {"type": "string", "description": "Submission time formatted as `YYYY-MM-DD HH:mm:ss.SSS`."},
                    "scheduled_time": {"type": "string", "description": "Execution start time formatted as `YYYY-MM-DD HH:mm:ss.SSS`."},
                    "end_time": {"type": "string", "description": "Completion time formatted as `YYYY-MM-DD HH:mm:ss.SSS`."},
                    "video_url": {"type": "string", "description": "Generated video URL; returned only when the task succeeded and valid for 24 hours."},
                    "orig_prompt": {"type": "string", "description": "Prompt actually used for generation after prompt extension."},
                    "results": {"type": "array", "items": {"$ref": "#/components/schemas/ProviderGeneratedMedia"}, "description": "Generated image records returned by image tasks."},
                    "code": {"type": "string", "description": "DashScope task error code."},
                    "message": {"type": "string", "description": "DashScope task error message."},
                },
            },
            "AlibabaTaskUsage": {
                "type": "object",
                "additionalProperties": True,
                "description": "DashScope task usage counters.",
                "properties": {
                    "duration": {"type": "number", "description": "Total billed video seconds."},
                    "input_video_duration": {"type": "integer", "description": "Input video seconds; fixed to 0 for text-to-video and image-to-video."},
                    "output_video_duration": {"type": "integer", "description": "Generated video seconds."},
                    "SR": {"type": "integer", "description": "Output resolution tier, for example 720."},
                    "ratio": {"type": "string", "description": "Output aspect ratio."},
                    "image_count": {"type": "integer", "description": "Number of successfully generated images."},
                },
            },
            "BlackForestLabsImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "description": "Black Forest Labs FLUX image generation request (union of the vendor's per-model `/v1/flux-*` request variants).",
                "properties": {
                    "prompt": {"type": "string", "default": "", "description": "Text prompt describing the requested image."},
                    "width": {"type": "integer", "minimum": 256, "maximum": 1440, "default": 1024, "description": "Output width in pixels."},
                    "height": {"type": "integer", "minimum": 256, "maximum": 1440, "default": 768, "description": "Output height in pixels."},
                    "aspect_ratio": {"type": "string", "default": "16:9", "description": "Requested aspect ratio such as 16:9; it takes precedence over width and height."},
                    "resolution": {"type": "string", "enum": ["768sq", "1k", "1.5k", "2k", "4k", "match_input"], "default": "1k", "description": "Output resolution tier for the FLUX 2 / 3 models."},
                    "seed": {"type": "integer", "description": "Optional deterministic seed."},
                    "output_format": {"type": "string", "enum": ["jpeg", "png", "webp"], "default": "jpeg", "description": "Requested output format."},
                    "safety_tolerance": {"type": "integer", "minimum": 0, "maximum": 6, "default": 2, "description": "Moderation strictness from 0 (strictest) to 6."},
                    "prompt_upsampling": {"type": "boolean", "default": False, "description": "Whether the provider rewrites the prompt for more detail."},
                    "raw": {"type": "boolean", "default": False, "description": "Return raw output without post-processing."},
                    "steps": {"type": "integer", "minimum": 1, "maximum": 50, "default": 28, "description": "Number of diffusion steps."},
                    "guidance": {"type": "number", "minimum": 1.5, "maximum": 5, "default": 3.0, "description": "Classifier-free guidance scale."},
                    "mode": {"type": "string", "enum": ["high", "fast"], "default": "high", "description": "Generation mode for models that trade quality for speed."},
                    "image_prompt": {"type": "string", "description": "Base64-encoded image used with FLUX Redux."},
                    "image_prompt_strength": {"type": "number", "minimum": 0, "maximum": 1, "default": 0.1, "description": "Strength of the image prompt."},
                    "images": {"oneOf": [{"type": "string"}, {"type": "array", "maxItems": 10, "items": {"type": "string"}}], "description": "Reference image URL(s) or base64 payload(s); one to ten total."},
                    "image": {"type": "string", "description": "Base64-encoded image to modify; may contain an alpha mask."},
                    "mask": {"type": "string", "description": "Base64-encoded mask for inpainting or erasing."},
                    "input_image": {"type": "string", "description": "Path to the input image."},
                    "input_image_2": {"type": "string", "description": "Second input image."},
                    "input_image_3": {"type": "string", "description": "Third input image."},
                    "input_image_4": {"type": "string", "description": "Fourth input image."},
                    "input_image_5": {"type": "string", "description": "Fifth input image."},
                    "input_image_6": {"type": "string", "description": "Sixth input image."},
                    "input_image_7": {"type": "string", "description": "Seventh input image."},
                    "input_image_8": {"type": "string", "description": "Eighth input image."},
                    "input_image_blob_path": {"type": "string", "description": "Blob path of an uploaded input image."},
                    "top": {"type": "integer", "minimum": 0, "maximum": 2048, "default": 0, "description": "Pixels to expand above the image."},
                    "bottom": {"type": "integer", "minimum": 0, "maximum": 2048, "default": 0, "description": "Pixels to expand below the image."},
                    "left": {"type": "integer", "minimum": 0, "maximum": 2048, "default": 0, "description": "Pixels to expand on the left."},
                    "right": {"type": "integer", "minimum": 0, "maximum": 2048, "default": 0, "description": "Pixels to expand on the right."},
                    "auto_crop": {"type": "boolean", "default": False, "description": "Auto-crop the result to the requested aspect ratio."},
                    "grounding": {"type": "boolean", "default": True, "description": "Ground the generation in the input image."},
                    "reference_offset_x": {"type": "integer", "description": "Left offset of the reference image on the output canvas; negative values allowed."},
                    "reference_offset_y": {"type": "integer", "description": "Top offset of the reference image on the output canvas; negative values allowed."},
                    "dilate_pixels": {"type": "integer", "minimum": 0, "maximum": 25, "default": 10, "description": "Mask dilation in pixels for erase operations."},
                    "disable_pup": {"type": "boolean", "default": False, "description": "Disable prompt upsampling for this request."},
                    "finetune_id": {"type": "string", "description": "Finetune id applied to the generation."},
                    "finetune_strength": {"type": "number", "minimum": 0, "maximum": 2, "default": 1.2, "description": "Strength of the finetune."},
                    "garment": {"type": "string", "description": "Garment image for virtual try-on."},
                    "person": {"type": "string", "description": "Person image for virtual try-on."},
                    "webhook_url": {"type": "string", "format": "uri", "minLength": 1, "maxLength": 2083, "description": "URL that receives webhook notifications."},
                    "webhook_secret": {"type": "string", "description": "Optional secret for webhook signature verification."},
                    "user": {"type": "string", "minLength": 1, "maxLength": 256, "description": "Opaque end-user identifier."},
                    "version": {"type": "string", "default": "latest", "description": "Endpoint version: `latest` or a dated release."},
                },
            },
            "BlackForestLabsImageGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Black Forest Labs asynchronous FLUX generation record.",
                "properties": {
                    "id": {"type": "string", "description": "Generation identifier used for polling."},
                    "status": {"type": "string", "description": "Task status, for example Pending, Ready, or Error."},
                    "progress": {"type": "number", "description": "Completion ratio between 0 and 1."},
                    "polling_url": {"type": "string", "description": "Provider polling URL for the generation."},
                    "result": {"type": "object", "additionalProperties": True, "description": "Generation output envelope carrying the generated sample."},
                    "details": {"type": "object", "additionalProperties": True, "description": "Provider diagnostics, including moderation reasons or error text."},
                },
            },
            "BlackForestLabsVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["mode"],
                "description": "Black Forest Labs FLUX 3 video generation request (`POST /v1/flux-3-video`). The vendor body is a discriminated union on `mode`: `t2v` requires `prompt`, `i2v` requires `prompt` and `keyframes`, `v2v` requires `prompt` and `start_video`, and `draft_enhance` requires `draft_cache`.",
                "properties": {
                    "mode": {"type": "string", "enum": ["t2v", "i2v", "v2v", "draft_enhance"], "description": "Generation mode; selects which other fields are required."},
                    "prompt": {"type": "string", "description": "Free-form prompt describing the video."},
                    "user": {"type": "string", "minLength": 1, "maxLength": 256, "description": "Opaque end-user identifier supplied by the calling platform."},
                    "aspect_ratio": {"type": "string", "enum": ["21:9", "2:1", "16:9", "4:3", "1:1", "3:4", "9:16", "9:21", "auto"], "description": "Output aspect ratio, or `auto` to let the harness choose from the prompt."},
                    "duration": {"type": ["integer", "string"], "minimum": 5, "maximum": 20, "default": "auto", "description": "Video duration in whole seconds (5-20), or `auto` to fit the content."},
                    "resolution": {"type": "string", "enum": ["hd", "fhd", "qhd", "uhd"], "default": "fhd", "description": "Video resolution class."},
                    "version": {"type": "string", "default": "latest", "description": "Endpoint version; `latest` (default) or a dated release."},
                    "generate_audio": {"type": "boolean", "default": True, "description": "Generate synchronized audio alongside the video."},
                    "safety_tolerance": {"type": "integer", "minimum": 0, "maximum": 7, "default": 2, "description": "Harm-moderation tolerance from 0 (strictest) to 7."},
                    "draft": {"type": "boolean", "default": False, "description": "Generate a fast preview and return a `draft_cache` bundle."},
                    "keyframes": {"oneOf": [{"type": "string"}, {"type": "array", "maxItems": 10, "items": {"type": "string"}}], "description": "Images used as video frames for `i2v`; a single URL/base64 image, an array, or `[timestamp, image]` keyframe pairs."},
                    "start_video": {"type": "string", "description": "Video to continue for `v2v`; an http(s) URL or base64 mp4."},
                    "draft_cache": {"type": "string", "description": "Encrypted draft-cache bundle from a prior `draft` generation (`draft_enhance`)."},
                },
            },
            "BlackForestLabsVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Black Forest Labs asynchronous FLUX video generation record; poll GET /black_forest_labs/v1/get_result until status is Ready.",
                "properties": {
                    "id": {"type": "string", "description": "Generation identifier used for polling."},
                    "status": {"type": "string", "description": "Task status, for example Pending, Ready, or Error."},
                    "progress": {"type": "number", "description": "Completion ratio between 0 and 1."},
                    "polling_url": {"type": "string", "description": "Provider polling URL for the generation."},
                    "result": {"type": "object", "additionalProperties": True, "description": "Generation output envelope carrying the generated video sample."},
                    "details": {"type": "object", "additionalProperties": True, "description": "Provider diagnostics, including moderation reasons or error text."},
                },
            },
            "BytedanceImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "ByteDance Ark Seedream image generation request; the vendor serves the official `/api/v3/images/generations` contract.",
                "properties": self._ark_image_request_properties("ByteDance Ark Seedream"),
            },
            "BytedanceImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "ByteDance Ark image generation response.",
                "properties": self._ark_image_response_properties("ByteDance Ark Seedream"),
            },
            "RunwayTextToImageRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["promptText"],
                "description": "Runway text-to-image task request (union of the vendor's per-model request variants).",
                "properties": {
                    "promptText": {"type": "string", "maxLength": 1000, "description": "Text prompt describing the requested image."},
                    "model": {"type": "string", "description": "Runway image model id, for example gen4_image."},
                    "ratio": {"type": "string", "description": "Requested aspect ratio such as 1920:1080."},
                    "seed": {"type": "integer", "minimum": 0, "maximum": 4294967295, "description": "Optional deterministic seed."},
                    "referenceImages": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference images carrying a uri and an optional tag."},
                    "contentModeration": {"type": "object", "additionalProperties": True, "description": "Content-moderation settings, for example `publicFigureThreshold`."},
                    "outputFormat": {"type": "string", "enum": ["webp", "png", "jpeg"], "description": "Output image format."},
                    "quality": {"type": "string", "enum": ["low", "medium", "high", "auto"], "description": "Generation quality tier."},
                    "background": {"type": "string", "enum": ["transparent", "opaque", "auto"], "description": "Output background."},
                    "backgroundColor": {"type": "string", "description": "Background color when the background is opaque."},
                    "outputCount": {"type": "integer", "minimum": 1, "maximum": 10, "description": "Number of images to generate."},
                    "grounding": {"type": "boolean", "description": "Enable grounding for the generation."},
                    "edit": {"type": "boolean", "description": "Run the model in edit mode."},
                    "preciseEdit": {"type": "boolean", "description": "Use precise editing."},
                    "maskUri": {"type": "string", "description": "Mask image URI for edit mode."},
                    "thinkingLevel": {"type": "string", "enum": ["minimal", "medium", "high"], "description": "Reasoning effort for image models that support it."},
                    "colors": {"type": "array", "items": {"type": "string"}, "description": "Palette colors requested by the caller."},
                },
            },
            "RunwayTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Runway generation task and its outputs.",
                "properties": {
                    "id": {"type": "string", "description": "Runway task identifier."},
                    "status": {"type": "string", "description": "Task status: PENDING, RUNNING, SUCCEEDED, FAILED, or CANCELLED."},
                    "progress": {"type": "number", "description": "Completion ratio between 0 and 1."},
                    "output": {"type": "array", "items": {"type": "string"}, "description": "Generated asset URLs."},
                    "failure": {"type": "string", "description": "Failure reason when the task did not succeed."},
                    "failureCode": {"type": "string", "description": "Provider failure code when the task did not succeed."},
                    "createdAt": {"type": "string", "description": "Task creation timestamp."},
                },
            },
            "RunwayTaskAccepted": {
                "type": "object",
                "additionalProperties": True,
                "required": ["id"],
                "description": "Runway task submission acknowledgement; poll the task through GET /runway/v1/tasks/{task_id}.",
                "properties": {
                    "id": {"type": "string", "description": "Runway task identifier used for polling."},
                    "estimatedCost": {"type": "object", "additionalProperties": True, "description": "Provider cost estimate for the submitted task, in credits."},
                },
            },
            "RunwayTextToVideoRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "promptText"],
                "description": "Runway text-to-video task request (union of the vendor's per-model request variants).",
                "properties": {
                    "model": {"type": "string", "description": "Runway video model id, for example gen4.5, veo3.1, or kling3.0_pro."},
                    "promptText": {"type": "string", "minLength": 1, "maxLength": 26000, "description": "Text prompt describing the requested video."},
                    "ratio": {"type": "string", "description": "Requested aspect ratio such as 1280:720."},
                    "duration": {"type": "integer", "minimum": 2, "maximum": 30, "description": "Requested duration in seconds; accepted bounds depend on the selected model."},
                    "seed": {"type": "integer", "minimum": 0, "maximum": 4294967295, "description": "Optional deterministic seed."},
                    "contentModeration": {"type": "object", "additionalProperties": True, "description": "Content-moderation settings, for example `publicFigureThreshold`."},
                    "outputFormat": {"type": "string", "enum": ["mp4", "mov", "prores", "png_sequence", "hdr10", "hlg", "sdr_rec709_10bit", "hdr_pq_12bit_master", "hdr_prores", "hdr_png_sequence", "hdr_exr_sequence", "hdr_exr_acescg_sequence_1_3", "hdr_exr_acescg_sequence_2_0"], "description": "Output container and encoding."},
                    "proresProfile": {"type": "string", "enum": ["422", "422 Proxy", "422 LT", "422 HQ", "4444", "4444 XQ"], "description": "ProRes profile when `outputFormat` is a ProRes variant."},
                    "audio": {"type": "boolean", "description": "Whether the output includes generated audio."},
                    "negativePrompt": {"type": "string", "minLength": 1, "maxLength": 1000, "description": "Content the model should avoid."},
                    "providerSettings": {"type": "object", "additionalProperties": True, "description": "Model-provider-specific settings."},
                    "references": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference images or videos."},
                    "referenceAudio": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference audio clips."},
                    "referenceVideos": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference videos."},
                    "resolution": {"type": "string", "enum": ["480p", "720p", "768p", "1080p", "2k", "720P", "768P", "1080P", "2K"], "description": "Output resolution tier."},
                    "cfgScale": {"type": "number", "minimum": 0, "maximum": 1, "description": "Classifier-free guidance scale."},
                    "bitrate": {"type": "string", "enum": ["standard", "high"], "description": "Output bitrate tier."},
                    "promptExpansionMode": {"type": "string", "enum": ["disabled", "balanced", "quality"], "description": "Prompt expansion mode."},
                    "draft": {"type": "boolean", "description": "Generate a cheaper draft."},
                    "draftTaskId": {"type": "string", "description": "Draft task to refine when generating the final video."},
                },
            },
            "RunwayImageToVideoRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "promptImage"],
                "description": "Runway image-to-video task request (union of the vendor's per-model request variants).",
                "properties": {
                    "model": {"type": "string", "description": "Runway video model id, for example gen4_turbo, kling3.0_pro, or seedance2."},
                    "promptImage": {"type": "string", "description": "First-frame image URL, Runway upload URI, or data URI."},
                    "promptText": {"type": "string", "minLength": 1, "maxLength": 26000, "description": "Optional text prompt that steers the motion."},
                    "ratio": {"type": "string", "description": "Requested aspect ratio such as 1280:720."},
                    "duration": {"type": "integer", "minimum": 2, "maximum": 30, "description": "Requested duration in seconds; accepted bounds depend on the selected model."},
                    "seed": {"type": "integer", "minimum": 0, "maximum": 4294967295, "description": "Optional deterministic seed."},
                    "contentModeration": {"type": "object", "additionalProperties": True, "description": "Content-moderation settings, for example `publicFigureThreshold`."},
                    "outputFormat": {"type": "string", "enum": ["mp4", "mov", "prores", "png_sequence", "hdr10", "hlg", "sdr_rec709_10bit", "hdr_pq_12bit_master", "hdr_prores", "hdr_png_sequence", "hdr_exr_sequence", "hdr_exr_acescg_sequence_1_3", "hdr_exr_acescg_sequence_2_0"], "description": "Output container and encoding."},
                    "proresProfile": {"type": "string", "enum": ["422", "422 Proxy", "422 LT", "422 HQ", "4444", "4444 XQ"], "description": "ProRes profile when `outputFormat` is a ProRes variant."},
                    "audio": {"type": "boolean", "description": "Whether the output includes generated audio."},
                    "negativePrompt": {"type": "string", "minLength": 1, "maxLength": 1000, "description": "Content the model should avoid."},
                    "providerSettings": {"type": "object", "additionalProperties": True, "description": "Model-provider-specific settings."},
                    "references": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference images or videos."},
                    "referenceAudio": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference audio clips."},
                    "referenceVideos": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Reference videos."},
                    "resolution": {"type": "string", "enum": ["480p", "720p", "768p", "1080p", "2k", "720P", "768P", "1080P", "2K"], "description": "Output resolution tier."},
                    "cfgScale": {"type": "number", "minimum": 0, "maximum": 1, "description": "Classifier-free guidance scale."},
                    "bitrate": {"type": "string", "enum": ["standard", "high"], "description": "Output bitrate tier."},
                    "promptExpansionMode": {"type": "string", "enum": ["disabled", "balanced", "quality"], "description": "Prompt expansion mode."},
                    "draft": {"type": "boolean", "description": "Generate a cheaper draft."},
                },
            },
            "StabilityImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "description": "Stability AI Stable Image generation request (union of the `core`, `ultra`, and `sd3` multipart variants).",
                "properties": {
                    "prompt": {"type": "string", "description": "Text prompt describing the requested image."},
                    "negative_prompt": {"type": "string", "description": "Content the model should avoid."},
                    "mode": {"type": "string", "enum": ["text-to-image", "image-to-image"], "default": "text-to-image", "description": "SD3 generation mode."},
                    "model": {"type": "string", "enum": ["sd3.5-large", "sd3.5-large-turbo", "sd3.5-medium"], "default": "sd3.5-large", "description": "SD3.5 model variant; the path mode selects the endpoint."},
                    "aspect_ratio": {"type": "string", "enum": ["21:9", "16:9", "3:2", "5:4", "1:1", "4:5", "2:3", "9:16", "9:21"], "default": "1:1", "description": "Requested aspect ratio."},
                    "seed": {"type": "integer", "description": "Optional deterministic seed; 0 randomizes."},
                    "output_format": {"type": "string", "enum": ["png", "jpeg", "webp"], "default": "png", "description": "Requested output format."},
                    "image": {"type": "string", "description": "Optional source image for image-to-image modes."},
                    "strength": {"type": "number", "minimum": 0, "maximum": 1, "description": "Image-to-image transformation strength between 0 and 1."},
                    "style_preset": {"type": "string", "description": "Named style preset applied to the generation."},
                    "cfg_scale": {"type": "number", "description": "Classifier-free guidance scale for SD3."},
                },
            },
            "StabilityImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Stability AI image generation response.",
                "properties": {
                    "image": {"type": "string", "description": "Base64-encoded generated image bytes."},
                    "finish_reason": {"type": "string", "description": "Why generation stopped, for example SUCCESS or CONTENT_FILTERED."},
                    "seed": {"type": "integer", "description": "Seed the provider actually used."},
                },
            },
            "BytedanceVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "content"],
                "description": "ByteDance Ark Seedance video generation task request; the vendor serves the official `/api/v3/contents/generations/tasks` contract.",
                "properties": self._ark_video_create_properties("ByteDance Ark Seedance"),
            },
            "BytedanceVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "ByteDance Ark content generation task and its generated video.",
                "properties": self._ark_video_task_properties("ByteDance Ark Seedance"),
            },
            "JimengVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "prompt"],
                "description": "Jimeng video generation request.",
                "properties": {
                    "model": {"type": "string", "description": "Jimeng video model id."},
                    "prompt": {"type": "string", "description": "Text prompt describing the requested video."},
                    "image": {"type": "string", "description": "Optional first-frame image URL or reference image reference."},
                    "duration": {"type": "integer", "description": "Requested duration in seconds."},
                    "ratio": {"type": "string", "description": "Requested aspect ratio such as 16:9."},
                    "fps": {"type": "integer", "description": "Requested frame rate."},
                    "seed": {"type": "integer", "description": "Optional deterministic seed."},
                    "callback_url": {"type": "string", "description": "Optional callback URL for task completion."},
                },
            },
            "JimengVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Jimeng video generation task and its generated video.",
                "properties": {
                    "task_id": {"type": "string", "description": "Jimeng task identifier."},
                    "id": {"type": "string", "description": "Jimeng task identifier when the provider echoes it under id."},
                    "status": {"type": "string", "description": "Task status, for example queued, running, or succeeded."},
                    "video_url": {"type": "string", "description": "Generated video URL once the task succeeded."},
                    "created_at": {"type": "integer", "description": "Task creation timestamp in Unix seconds."},
                    "error": {"type": "object", "additionalProperties": True, "description": "Task error envelope with code and message."},
                },
            },
            "LumaKeyframe": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "description": "One Luma keyframe: an image URL (`type=image`) or another generation id (`type=generation`).",
                "properties": {
                    "type": {"type": "string", "enum": ["image", "generation"], "description": "Keyframe reference type."},
                    "url": {"type": "string", "format": "uri", "description": "Image URL when `type` is `image`."},
                    "id": {"type": "string", "format": "uuid", "description": "Generation id when `type` is `generation`."},
                },
            },
            "LumaKeyframes": {
                "type": "object",
                "additionalProperties": True,
                "description": "Luma first and last keyframes.",
                "properties": {
                    "frame0": {"allOf": [{"$ref": "#/components/schemas/LumaKeyframe"}], "description": "First frame."},
                    "frame1": {"allOf": [{"$ref": "#/components/schemas/LumaKeyframe"}], "description": "Last frame."},
                },
            },
            "LumaConcept": {
                "type": "object",
                "additionalProperties": True,
                "required": ["key"],
                "description": "Luma concept reference.",
                "properties": {
                    "key": {"type": "string", "description": "Concept key."},
                },
            },
            "LumaVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "Luma Dream Machine video generation request (`POST /dream-machine/v1/generations/video`).",
                "properties": {
                    "generation_type": {"type": "string", "enum": ["video"], "default": "video", "description": "Generation type."},
                    "prompt": {"type": "string", "description": "Text prompt describing the requested video."},
                    "aspect_ratio": {"type": "string", "enum": ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"], "default": "16:9", "description": "Output aspect ratio."},
                    "loop": {"type": "boolean", "description": "Whether the generated video loops seamlessly."},
                    "keyframes": {"allOf": [{"$ref": "#/components/schemas/LumaKeyframes"}], "description": "First and last keyframes for image-to-video or extension."},
                    "callback_url": {"type": "string", "format": "uri", "description": "Callback URL notified when the generation starts, completes, or fails."},
                    "model": {"type": "string", "enum": ["ray-2", "ray-flash-2"], "default": "ray-2", "description": "Luma video model."},
                    "resolution": {"type": "string", "description": "Output resolution: `540p`, `720p`, `1080p`, `4k`, or a model-specific value."},
                    "duration": {"type": "string", "description": "Output duration: `5s`, `9s`, or a model-specific value."},
                    "concepts": {"type": "array", "items": {"$ref": "#/components/schemas/LumaConcept"}, "description": "Concept references."},
                },
            },
            "LumaVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Luma Dream Machine generation record and its assets.",
                "properties": {
                    "id": {"type": "string", "format": "uuid", "description": "Luma generation identifier."},
                    "generation_type": {"type": "string", "enum": ["video", "image"], "default": "video", "description": "Generation type."},
                    "state": {"type": "string", "enum": ["queued", "dreaming", "completed", "failed"], "description": "Generation state."},
                    "failure_reason": {"type": "string", "description": "Failure reason when the generation did not complete."},
                    "created_at": {"type": "string", "format": "date-time", "description": "Generation creation timestamp."},
                    "assets": {"allOf": [{"$ref": "#/components/schemas/LumaGenerationAssets"}], "description": "Generated assets."},
                    "model": {"type": "string", "description": "Model used for the generation."},
                    "request": {"type": "object", "additionalProperties": True, "description": "Request parameters echoed back by Luma."},
                },
            },
            "LumaGenerationAssets": {
                "type": "object",
                "additionalProperties": True,
                "description": "Luma generation assets.",
                "properties": {
                    "video": {"type": "string", "format": "uri", "description": "Generated video URL."},
                    "image": {"type": "string", "format": "uri", "description": "Generated image URL."},
                },
            },
            "PixverseVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "prompt", "duration", "quality", "aspect_ratio"],
                "description": "PixVerse text-to-video generation request (`POST /openapi/v2/video/text/generate`).",
                "properties": {
                    "model": {"type": "string", "enum": ["v6-max", "c1", "v6", "v3.5", "v4", "v4.5", "v5", "v5-fast", "v5.5", "v5.6"], "description": "PixVerse model id."},
                    "prompt": {"type": "string", "maxLength": 5000, "description": "Text prompt describing the requested video."},
                    "duration": {"type": "integer", "minimum": 1, "maximum": 15, "description": "Requested duration in seconds."},
                    "quality": {"type": "string", "enum": ["360p", "540p", "720p", "1080p"], "description": "Output quality tier."},
                    "seed": {"type": "integer", "minimum": 0, "maximum": 2147483647, "description": "Optional deterministic seed."},
                    "webhook_id": {"type": "string", "description": "Webhook registration id notified when the task changes state."},
                    "aspect_ratio": {"type": "string", "enum": ["16:9", "9:16", "4:3", "3:4", "1:1", "2:3", "3:2", "21:9"], "description": "Output aspect ratio."},
                    "generate_audio_switch": {"type": "boolean", "default": False, "description": "Generate synchronized audio."},
                    "generate_multi_clip_switch": {"type": "boolean", "default": False, "description": "Generate a multi-clip video."},
                },
            },
            "PixverseTaskResp": {
                "type": "object",
                "additionalProperties": True,
                "description": "PixVerse task payload shared by creation and polling.",
                "properties": {
                    "video_id": {"type": "integer", "minimum": 1, "description": "Task id returned by creation; poll it through the result endpoint."},
                    "id": {"type": "integer", "minimum": 1, "description": "Task id returned by the result endpoint."},
                    "status": {"type": "integer", "enum": [1, 5, 7, 8], "description": "1 completed, 5 generating, 7 moderation failed, 8 generation failed."},
                    "url": {"type": "string", "description": "Output URL; only ready when `status` is 1."},
                    "prompt": {"type": "string", "description": "Task prompt."},
                    "negative_prompt": {"type": "string", "description": "Task negative prompt."},
                    "outputWidth": {"type": "integer", "description": "Output width; may be 0 while processing."},
                    "outputHeight": {"type": "integer", "description": "Output height; may be 0 while processing."},
                    "resolution_ratio": {"type": "integer", "description": "Service resolution field."},
                    "seed": {"type": "integer", "description": "Generation seed."},
                    "size": {"type": "integer", "description": "Service size field."},
                    "style": {"type": "string", "description": "Style identifier."},
                    "create_time": {"type": "string", "format": "date-time", "description": "Task creation timestamp."},
                    "modify_time": {"type": "string", "format": "date-time", "description": "Last update timestamp."},
                    "quality": {"type": "string", "description": "Output quality."},
                    "duration": {"type": "integer", "description": "Service task duration."},
                    "aspect_ratio": {"type": "string", "description": "Task aspect ratio."},
                    "has_audio": {"type": "boolean", "description": "Whether the result includes audio."},
                    "credits": {"type": "integer", "description": "Credits consumed by the task."},
                    "path": {"type": "string", "description": "Service path."},
                    "customer_paths": {"type": "object", "additionalProperties": True, "description": "Capability-specific metadata."},
                },
            },
            "PixverseErrorDetail": {
                "type": "object",
                "additionalProperties": True,
                "description": "PixVerse supplemental error detail.",
                "properties": {
                    "Type": {"type": "string", "description": "Stable error type identifier."},
                    "Message": {"type": "string", "description": "Error cause and suggested action."},
                    "Param": {"type": "object", "additionalProperties": True, "description": "Error parameters such as `Fields`, `AllowedValues`, or `RequiredField`."},
                },
            },
            "PixverseVideoGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "PixVerse generation submission acknowledgement.",
                "properties": self._pixverse_envelope_properties(),
            },
            "PixverseVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "PixVerse video generation status and its outputs.",
                "properties": self._pixverse_envelope_properties(),
            },
            "ZhipuImageResult": {
                "type": "object",
                "additionalProperties": True,
                "required": ["url"],
                "description": "One generated Zhipu image.",
                "properties": {
                    "url": {"type": "string", "description": "Image URL; the temporary link is valid for 30 days."},
                },
            },
            "ZhipuContentFilter": {
                "type": "object",
                "additionalProperties": True,
                "description": "Zhipu content-safety verdict.",
                "properties": {
                    "role": {"type": "string", "enum": ["assistant", "user", "history"], "description": "Stage the safety check applied to."},
                    "level": {"type": "integer", "minimum": 0, "maximum": 3, "description": "Severity from 0 (most severe) to 3 (mild)."},
                },
            },
            "ZhipuImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "prompt"],
                "description": "Zhipu GLM-Image / CogView image generation request (`POST /api/paas/v4/images/generations`).",
                "properties": {
                    "model": {"type": "string", "enum": ["glm-image", "cogview-4-250304", "cogview-4", "cogview-3-flash"], "description": "Image model code."},
                    "prompt": {"type": "string", "description": "Text prompt describing the requested image."},
                    "quality": {"type": "string", "enum": ["hd", "standard"], "default": "hd", "description": "Output quality; `glm-image` supports only `hd`."},
                    "size": {"type": "string", "default": "1280x1280", "description": "Output size such as `1280x1280`; allowed enum values and pixel bounds depend on the model."},
                    "watermark_enabled": {"type": "boolean", "description": "Whether the vendor adds explicit and implicit AI watermarks."},
                    "user_id": {"type": "string", "minLength": 6, "maxLength": 128, "description": "Stable end-user identifier for abuse attribution."},
                },
            },
            "ZhipuImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Zhipu image generation response.",
                "properties": {
                    "created": {"type": "integer", "description": "Request creation time as a Unix timestamp in seconds."},
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/ZhipuImageResult"}, "description": "Generated image records; the current API returns one image."},
                    "content_filter": {"type": "array", "items": {"$ref": "#/components/schemas/ZhipuContentFilter"}, "description": "Content-safety verdicts."},
                },
            },
            "ZhipuVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "Zhipu CogVideoX video generation request (`POST /api/paas/v4/videos/generations`). `prompt` or `image_url` must be supplied.",
                "properties": {
                    "model": {"type": "string", "description": "Video model code, for example `cogvideox-3`."},
                    "prompt": {"type": "string", "description": "Text prompt; at most 512 characters. `prompt` and `image_url` cannot both be empty."},
                    "image_url": {
                        "oneOf": [
                            {"type": "string", "format": "uri", "description": "Single image URL."},
                            {"type": "string", "format": "byte", "description": "Base64-encoded image data URL."},
                            {"type": "array", "items": {"type": "string", "format": "uri"}, "minItems": 2, "maxItems": 2, "description": "First and last frame URLs."},
                        ],
                        "description": "First-frame image, first/last-frame pair, or Base64 payload.",
                    },
                    "quality": {"type": "string", "enum": ["speed", "quality"], "default": "speed", "description": "Output mode: speed-first or quality-first."},
                    "with_audio": {"type": "boolean", "default": False, "description": "Generate an AI audio track."},
                    "watermark_enabled": {"type": "boolean", "description": "Whether the vendor adds explicit and implicit AI watermarks."},
                    "size": {"type": "string", "description": "Output size such as `1920x1080`; the allowed set depends on the model."},
                    "fps": {"type": "integer", "enum": [30, 60], "default": 30, "description": "Frame rate."},
                    "duration": {"type": "integer", "enum": [5, 10], "default": 5, "description": "Video duration in seconds."},
                    "request_id": {"type": "string", "description": "Client-supplied unique request id."},
                    "user_id": {"type": "string", "minLength": 6, "maxLength": 128, "description": "Stable end-user identifier for abuse attribution."},
                },
            },
            "ZhipuVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Zhipu asynchronous video/image generation result.",
                "properties": {
                    "id": {"type": "string", "description": "Asynchronous task id, present on the create response."},
                    "model": {"type": "string", "description": "Model that served the task."},
                    "request_id": {"type": "string", "description": "Request id echoed back by the provider."},
                    "created": {"type": "integer", "description": "Request creation time as a Unix timestamp in seconds."},
                    "task_status": {"type": "string", "enum": ["PROCESSING", "SUCCESS", "FAIL"], "description": "Task status."},
                    "video_result": {"type": "array", "items": {"$ref": "#/components/schemas/ZhipuVideoResult"}, "description": "Generated video outputs."},
                    "image_result": {"type": "array", "items": {"$ref": "#/components/schemas/ZhipuImageResult"}, "description": "Generated image outputs for asynchronous image tasks."},
                },
            },
            "ZhipuVideoResult": {
                "type": "object",
                "additionalProperties": True,
                "description": "One generated Zhipu video.",
                "properties": {
                    "url": {"type": "string", "description": "Video URL."},
                    "cover_image_url": {"type": "string", "description": "Cover image URL."},
                },
            },
            "MinimaxImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "prompt"],
                "description": "MiniMax image generation request (union of the legacy text-to-image and image-to-image `/v1/image_generation` variants).",
                "properties": {
                    "model": {"type": "string", "enum": ["image-01", "image-01-live"], "description": "MiniMax image model id."},
                    "prompt": {"type": "string", "description": "Text prompt describing the requested image."},
                    "aspect_ratio": {"type": "string", "enum": ["1:1", "16:9", "4:3", "3:2", "2:3", "3:4", "9:16", "21:9"], "description": "Requested aspect ratio."},
                    "width": {"type": "integer", "description": "Output width in pixels when aspect_ratio is omitted."},
                    "height": {"type": "integer", "description": "Output height in pixels when aspect_ratio is omitted."},
                    "response_format": {"type": "string", "enum": ["url", "base64"], "default": "url", "description": "Response format: url or base64."},
                    "seed": {"type": "integer", "description": "Optional deterministic seed."},
                    "n": {"type": "integer", "default": 1, "description": "Number of images to generate."},
                    "prompt_optimizer": {"type": "boolean", "default": False, "description": "Whether the provider rewrites the prompt for more detail."},
                    "subject_reference": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Subject reference images for image-to-image (image-01-live)."},
                },
            },
            "MinimaxImageData": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax generated-image envelope.",
                "properties": {
                    "image_urls": {"type": "array", "items": {"type": "string"}, "description": "Image links when `response_format` is url."},
                    "image_base64": {"type": "array", "items": {"type": "string"}, "description": "Base64 images when `response_format` is base64."},
                },
            },
            "MinimaxImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax image generation response.",
                "properties": {
                    "id": {"type": "string", "description": "MiniMax request identifier."},
                    "data": {"$ref": "#/components/schemas/MinimaxImageData"},
                    "metadata": {"type": "object", "additionalProperties": True, "description": "Generation counters such as succeeded_count and failed_count."},
                    "base_resp": {"$ref": "#/components/schemas/MinimaxBaseResp"},
                },
            },
            "MinimaxVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "prompt"],
                "description": "MiniMax Hailuo video generation task request.",
                "properties": {
                    "model": {"type": "string", "enum": ["MiniMax-Hailuo-2.3", "MiniMax-Hailuo-02", "T2V-01-Director", "T2V-01"], "description": "MiniMax video model id."},
                    "prompt": {"type": "string", "description": "Text prompt describing the requested video."},
                    "duration": {"type": "integer", "description": "Requested duration in seconds."},
                    "resolution": {"type": "string", "enum": ["720P", "768P", "1080P"], "description": "Requested resolution."},
                    "first_frame_image": {"type": "string", "description": "Optional first-frame image URL or base64 payload for image-to-video."},
                    "last_frame_image": {"type": "string", "description": "Optional last-frame image URL or base64 payload."},
                    "callback_url": {"type": "string", "description": "Optional callback URL for task completion."},
                    "prompt_optimizer": {"type": "boolean", "description": "Whether the provider rewrites the prompt for more detail."},
                    "fast_pretreatment": {"type": "boolean", "description": "Whether the provider shortens prompt preprocessing time."},
                },
            },
            "MinimaxVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax asynchronous video generation task, its status, and the produced file id.",
                "properties": {
                    "task_id": {"type": "string", "description": "MiniMax video generation task identifier."},
                    "file_id": {"type": "string", "description": "Generated file identifier; resolve it to a URL through the file retrieve endpoint."},
                    "status": {"type": "string", "enum": ["Preparing", "Queueing", "Processing", "Success", "Fail"], "description": "Task status."},
                    "video_width": {"type": "integer", "description": "Generated video width in pixels."},
                    "video_height": {"type": "integer", "description": "Generated video height in pixels."},
                    "base_resp": {"$ref": "#/components/schemas/MinimaxBaseResp"},
                },
            },
            "MinimaxFileRetrieveResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax file metadata and its download URL.",
                "properties": {
                    "file": {"type": "object", "additionalProperties": True, "description": "File envelope carrying download_url, file_id, bytes, filename, and created_at."},
                    "base_resp": {"$ref": "#/components/schemas/MinimaxBaseResp"},
                },
            },
            "MinimaxTextToSpeechRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "text"],
                "description": "MiniMax T2A v2 speech synthesis request (`POST /v1/t2a_v2`).",
                "properties": {
                    "model": {"type": "string", "enum": ["speech-2.8-hd", "speech-2.8-turbo", "speech-2.6-hd", "speech-2.6-turbo", "speech-02-hd", "speech-02-turbo", "speech-01-hd", "speech-01-turbo"], "description": "Speech synthesis model."},
                    "text": {"type": "string", "maxLength": 10000, "description": "Text to synthesize; at most 10,000 characters, `\\n` for paragraph breaks, `<#x#>` pause markers."},
                    "stream": {"type": "boolean", "default": False, "description": "When true the vendor streams audio frames instead of one JSON body."},
                    "stream_options": {"allOf": [{"$ref": "#/components/schemas/MinimaxStreamOptions"}], "description": "Streaming output options."},
                    "voice_setting": {"type": "object", "additionalProperties": True, "description": "Voice envelope: voice_id, speed, vol, pitch, and emotion."},
                    "audio_setting": {"type": "object", "additionalProperties": True, "description": "Audio envelope: sample_rate, bitrate, format, and channel."},
                    "pronunciation_dict": {"type": "object", "additionalProperties": True, "description": "Optional pronunciation overrides for specific words."},
                    "timbre_weights": {"type": "array", "items": {"$ref": "#/components/schemas/MinimaxTimbreWeight"}, "description": "Mixed-voice weights; `voice_setting.voice_id` is left empty when used."},
                    "language_boost": {"type": "string", "description": "Language hint that improves pronunciation; `auto` lets the model detect it."},
                    "text_normalization_mode": {"type": "string", "enum": ["basic", "quality"], "description": "Text normalization mode; overrides `voice_setting.text_normalization`."},
                    "voice_modify": {"allOf": [{"$ref": "#/components/schemas/MinimaxVoiceModify"}], "description": "Voice effect configuration."},
                    "subtitle_enable": {"type": "boolean", "default": False, "description": "Whether the vendor also returns subtitle timings."},
                    "subtitle_type": {"type": "string", "enum": ["sentence", "word", "word_streaming"], "default": "sentence", "description": "Subtitle granularity."},
                    "output_format": {"type": "string", "enum": ["url", "hex"], "default": "hex", "description": "Audio delivery format; streaming supports only `hex`."},
                },
            },
            "MinimaxStreamOptions": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax TTS streaming options.",
                "properties": {
                    "exclude_aggregated_audio": {"type": "boolean", "default": False, "description": "Omit the aggregated audio from the final chunk."},
                },
            },
            "MinimaxTimbreWeight": {
                "type": "object",
                "additionalProperties": True,
                "required": ["voice_id", "weight"],
                "description": "One voice in a mixed-voice TTS request.",
                "properties": {
                    "voice_id": {"type": "string", "description": "Voice id."},
                    "weight": {"type": "integer", "description": "Relative weight of this voice."},
                },
            },
            "MinimaxVoiceModify": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax TTS voice effects.",
                "properties": {
                    "pitch": {"type": "integer", "minimum": -100, "maximum": 100, "description": "Deepen/brighten adjustment."},
                    "intensity": {"type": "integer", "minimum": -100, "maximum": 100, "description": "Stronger/softer adjustment."},
                    "timbre": {"type": "integer", "minimum": -100, "maximum": 100, "description": "Nasal/crisp adjustment."},
                    "sound_effects": {"type": "string", "enum": ["spacious_echo", "auditorium_echo", "lofi_telephone", "robotic"], "description": "One optional sound effect."},
                },
            },
            "MinimaxTextToSpeechResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax T2A v2 response. data.audio is hex-encoded audio; usage_characters is the billed count.",
                "properties": {
                    "data": {"type": "object", "additionalProperties": True, "description": "Audio envelope carrying the hex-encoded audio payload."},
                    "extra_info": {"type": "object", "additionalProperties": True, "description": "Synthesis metrics: audio_length, audio_size, word_count, and usage_characters."},
                    "trace_id": {"type": "string", "description": "MiniMax trace id for support."},
                    "base_resp": {"$ref": "#/components/schemas/MinimaxBaseResp"},
                },
            },
            "MinimaxBaseResp": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax business status envelope returned by every media endpoint.",
                "properties": {
                    "status_code": {"type": "integer", "description": "MiniMax business status code; 0 means success."},
                    "status_msg": {"type": "string", "description": "MiniMax business status message."},
                },
            },
            "XaiImageUrl": {
                "type": "object",
                "additionalProperties": True,
                "description": "An xAI image input: a public URL, a base64 data URL, or an xAI Files API id.",
                "properties": {
                    "url": {"type": "string", "description": "Public URL or base64 data URL of the image (JPEG, PNG, or WebP). The vendor also accepts image_url for compatibility."},
                    "file_id": {"type": "string", "description": "File ID from the xAI Files API; mutually exclusive with url."},
                },
            },
            "XaiVideoUrl": {
                "type": "object",
                "additionalProperties": True,
                "description": "An xAI video input or output reference. Provide `url` or `file_id` when used as an input.",
                "properties": {
                    "url": {"type": "string", "description": "Public URL or base64 data URL of the video."},
                    "file_id": {"type": "string", "description": "File ID from the xAI Files API; mutually exclusive with `url`."},
                    "duration": {"type": "integer", "description": "Duration of the video in seconds when returned by xAI."},
                },
            },
            "XaiVideoInput": {
                "type": "object",
                "additionalProperties": True,
                "description": "xAI video input for edit and extension requests; provide `url` or `file_id`.",
                "properties": {
                    "url": {"type": "string", "description": "Public URL or base64 data URL of the video."},
                    "file_id": {"type": "string", "description": "File ID from the xAI Files API; mutually exclusive with `url`."},
                },
            },
            "XaiUsage": {
                "type": "object",
                "additionalProperties": True,
                "required": ["cost_in_usd_ticks"],
                "description": "xAI usage block. cost_in_usd_ticks is the authoritative charge: divide by 10,000,000 for USD.",
                "properties": {
                    "cost_in_usd_ticks": {"type": "integer", "description": "Accurate cost of this request in USD ticks."},
                    "prompt_tokens": {"type": "integer", "description": "Total prompt tokens used."},
                    "completion_tokens": {"type": "integer", "description": "Total completion tokens used."},
                    "total_tokens": {"type": "integer", "description": "Prompt plus completion tokens."},
                    "num_sources_used": {"type": "integer", "description": "Number of live-search sources used."},
                },
            },
            "XaiGeneratedImage": {
                "type": "object",
                "additionalProperties": True,
                "description": "One generated image, as a URL, a base64 payload, or a Files API output reference.",
                "properties": {
                    "url": {"type": "string", "description": "URL of the generated image when response_format is url or omitted."},
                    "b64_json": {"type": "string", "description": "Base64-encoded image bytes (without the data-URI prefix) when response_format is b64_json."},
                    "mime_type": {"type": "string", "description": "MIME type of the generated image, for example image/png."},
                    "file_output": {"type": "object", "additionalProperties": True, "description": "Files API reference returned when storage_options was set."},
                    "storage_error": {"type": "string", "description": "Human-readable error when storage_options was set but the upload failed."},
                },
            },
            "XaiImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "description": "xAI Grok Imagine image generation request (GenerateImageRequest).",
                "properties": {
                    "prompt": {"type": "string", "description": "Prompt for image generation."},
                    "model": {"type": "string", "description": "Model to be used, for example grok-imagine-image-2.0."},
                    "n": {"type": "integer", "minimum": 1, "maximum": 10, "default": 1, "description": "Number of images to be generated."},
                    "aspect_ratio": {"type": "string", "enum": ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2", "9:19.5", "19.5:9", "9:20", "20:9", "1:2", "2:1", "21:9", "5:2", "auto"], "description": "Aspect ratio of the generated image; auto picks the best ratio for the prompt. Only supported by grok-imagine models."},
                    "resolution": {"type": "string", "enum": ["1k", "1.5k", "2k"], "description": "Resolution of the generated image; defaults to 1k and is only supported by grok-imagine models."},
                    "response_format": {"type": "string", "enum": ["url", "b64_json"], "default": "url", "description": "Response format to return the image in."},
                    "deferred": {"type": "boolean", "description": "When set, the request returns immediately with a request_id and the image is generated in the background; poll GET /xai/v1/images/{request_id}."},
                    "output": {"type": "object", "additionalProperties": True, "description": "Optional output destination: each generated image is uploaded via HTTP PUT to the matching signed URL instead of xAI-hosted storage."},
                    "storage_options": {"type": "object", "additionalProperties": True, "description": "Optional output storage configuration; generated images are stored in the Files API."},
                    "user": {"type": "string", "description": "Unique identifier representing the end-user, for abuse monitoring."},
                },
            },
            "XaiImageEditRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "description": "xAI Grok Imagine image edit request (EditImageRequest).",
                "properties": {
                    "prompt": {"type": "string", "description": "Prompt for image editing."},
                    "model": {"type": "string", "description": "Model to be used."},
                    "image": {"$ref": "#/components/schemas/XaiImageUrl"},
                    "images": {"type": "array", "items": {"$ref": "#/components/schemas/XaiImageUrl"}, "description": "Input images for multi-reference editing; mutually exclusive with image."},
                    "n": {"type": "integer", "description": "Number of image edits to be generated."},
                    "aspect_ratio": {"type": "string", "enum": ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2", "9:19.5", "19.5:9", "9:20", "20:9", "1:2", "2:1", "21:9", "5:2", "auto"], "description": "Aspect ratio of the output image for multi-image editing; single-image edits auto-detect it."},
                    "resolution": {"type": "string", "enum": ["1k", "1.5k", "2k"], "description": "Resolution of the edited image; defaults to 1k."},
                    "response_format": {"type": "string", "enum": ["url", "b64_json"], "default": "url", "description": "Response format to return the image in."},
                    "deferred": {"type": "boolean", "description": "When set, the request returns immediately with a request_id and the edit is generated in the background."},
                    "output": {"type": "object", "additionalProperties": True, "description": "Optional output destination for the generated images."},
                    "storage_options": {"type": "object", "additionalProperties": True, "description": "Optional output storage configuration."},
                    "user": {"type": "string", "description": "Unique identifier representing the end-user, for abuse monitoring."},
                },
            },
            "XaiImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["data"],
                "description": "xAI generated-image response (GeneratedImageResponse).",
                "properties": {
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/XaiGeneratedImage"}, "description": "Generated image objects."},
                    "usage": {"$ref": "#/components/schemas/XaiUsage"},
                },
            },
            "XaiDeferredImageResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["request_id", "status"],
                "description": "xAI deferred-image poll result: HTTP 202 while pending, 200 with data when done, or a body error when failed.",
                "properties": {
                    "request_id": {"type": "string", "description": "The polled request id."},
                    "status": {"type": "string", "enum": ["pending", "done", "failed"], "description": "Deferred image status."},
                    "data": {"type": "array", "items": {"$ref": "#/components/schemas/XaiGeneratedImage"}, "description": "The generated images; present when done."},
                    "error": {"type": "object", "additionalProperties": True, "description": "Failure body returned when status is failed."},
                    "usage": {"$ref": "#/components/schemas/XaiUsage"},
                },
            },
            "XaiVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "description": "xAI Grok Imagine video generation request (GenerateVideoRequest). prompt is required for text-to-video and reference-to-video and optional when image supplies the first frame.",
                "properties": {
                    "prompt": {"type": "string", "description": "Prompt for video generation."},
                    "model": {"type": "string", "description": "Model to be used, for example grok-imagine-video-1.5."},
                    "duration": {"type": "integer", "minimum": 1, "maximum": 15, "description": "Video duration in seconds; default 8. The vendor also accepts seconds for OpenAI API compatibility."},
                    "image": {"$ref": "#/components/schemas/XaiImageUrl"},
                    "keyframes": {"type": "array", "items": {"$ref": "#/components/schemas/XaiImageUrl"}, "description": "Optional mid-video keyframe anchors, strictly between the endpoint pins."},
                    "reference_images": {"type": "array", "items": {"$ref": "#/components/schemas/XaiImageUrl"}, "description": "Optional reference images for reference-to-video generation."},
                    "reference_audios": {"type": "array", "items": {"type": "string"}, "description": "Optional reference audio clips (voice identity) for reference-to-video generation."},
                    "aspect_ratio": {"type": "string", "description": "Aspect ratio of the generated video."},
                    "resolution": {"type": "string", "description": "Resolution of the generated video."},
                    "output": {"type": "object", "additionalProperties": True, "description": "Optional output destination for the generated video."},
                    "storage_options": {"type": "object", "additionalProperties": True, "description": "Optional output storage configuration."},
                    "user": {"type": "string", "description": "Unique identifier representing the end-user."},
                },
            },
            "XaiVideoEditRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt", "video"],
                "description": "xAI video edit request (EditVideoRequest).",
                "properties": {
                    "prompt": {"type": "string", "description": "Prompt for video editing."},
                    "video": {"$ref": "#/components/schemas/XaiVideoInput"},
                    "model": {"type": "string", "description": "Model to be used."},
                    "output": {"type": "object", "additionalProperties": True, "description": "Optional output destination for the edited video."},
                    "storage_options": {"type": "object", "additionalProperties": True, "description": "Optional output storage configuration."},
                    "user": {"type": "string", "description": "Unique identifier representing the end-user."},
                },
            },
            "XaiVideoExtensionRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt", "video"],
                "description": "xAI video extension request (ExtendVideoRequest).",
                "properties": {
                    "prompt": {"type": "string", "description": "Prompt describing what should happen next in the video."},
                    "video": {"$ref": "#/components/schemas/XaiVideoInput"},
                    "duration": {"type": "integer", "minimum": 2, "maximum": 10, "description": "Duration of the extension segment in seconds; defaults to 6."},
                    "model": {"type": "string", "description": "Model to be used."},
                    "output": {"type": "object", "additionalProperties": True, "description": "Optional output destination for the extended video."},
                    "storage_options": {"type": "object", "additionalProperties": True, "description": "Optional output storage configuration."},
                },
            },
            "XaiVideoStartResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["request_id"],
                "description": "xAI deferred video start acknowledgement (StartDeferredResponse).",
                "properties": {
                    "request_id": {"type": "string", "description": "Unique request ID to poll for the result."},
                },
            },
            "XaiVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "required": ["status"],
                "description": "xAI video task result (VideoResponse): poll GET /xai/v1/videos/{request_id}.",
                "properties": {
                    "request_id": {"type": "string", "description": "The polled request id."},
                    "status": {"type": "string", "description": "Status of the video generation: done when the video is ready."},
                    "progress": {"type": "integer", "minimum": 0, "maximum": 100, "description": "Approximate completion percentage (0-100)."},
                    "model": {"type": "string", "description": "The model used to generate the video; omitted when status is failed."},
                    "video": {"$ref": "#/components/schemas/XaiVideoUrl"},
                    "usage": {"$ref": "#/components/schemas/XaiUsage"},
                    "error": {"type": "object", "additionalProperties": True, "description": "Failure body returned when the task failed."},
                },
            },
            "MurekaMusicGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "Mureka song generation request.",
                "properties": {
                    "model": {"type": "string", "description": "Mureka music model id, for example mureka-o1."},
                    "prompt": {"type": "string", "description": "Description of the song to generate."},
                    "lyrics": {"type": "string", "description": "Lyrics to sing, when the caller supplies them instead of a prompt."},
                    "title": {"type": "string", "description": "Song title."},
                    "tags": {"type": "array", "items": {"type": "string"}, "description": "Style or mood tags that steer the generation."},
                    "duration": {"type": "integer", "description": "Requested duration in seconds."},
                    "reference_audio_url": {"type": "string", "description": "Optional reference audio URL that steers the style."},
                    "callback_url": {"type": "string", "description": "Optional callback URL for task completion."},
                },
            },
            "MurekaMusicGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Mureka song generation task and its produced audio.",
                "properties": {
                    "task_id": {"type": "string", "description": "Mureka task identifier."},
                    "id": {"type": "string", "description": "Mureka task identifier when the provider echoes it under id."},
                    "status": {"type": "string", "description": "Task status: preparing, running, succeeded, or failed."},
                    "audio_url": {"type": "string", "description": "Generated audio URL once the task succeeded."},
                    "title": {"type": "string", "description": "Generated song title."},
                    "duration": {"type": "integer", "description": "Generated duration in seconds."},
                    "error": {"type": "object", "additionalProperties": True, "description": "Task error envelope with code and message."},
                },
            },
            "ElevenLabsMusicGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "description": "ElevenLabs music generation request (`POST /v1/music`). Supply `prompt`, or `composition_plan`, but not both.",
                "properties": {
                    "prompt": {"type": "string", "maxLength": 4100, "description": "Text prompt to generate a song from; mutually exclusive with `composition_plan`."},
                    "generation_mode": {"type": "string", "enum": ["track", "loop", "ambience", "video_to_music"], "description": "Generation mode hint; only usable with `prompt`."},
                    "music_prompt": {"$ref": "#/components/schemas/ElevenLabsMusicPrompt"},
                    "lyrics_text": {"type": "string", "maxLength": 4000, "description": "Lyrics to use for the generation."},
                    "composition_plan": {"oneOf": [{"$ref": "#/components/schemas/ElevenLabsMusicPrompt"}, {"$ref": "#/components/schemas/ElevenLabsCompositionPlan"}], "description": "Detailed composition plan; mutually exclusive with `prompt`."},
                    "music_length_ms": {"type": "integer", "minimum": 3000, "maximum": 600000, "description": "Song length in milliseconds; only used with `prompt`."},
                    "model_id": {"type": "string", "enum": ["music_v1", "music_v2", "music_v2_5"], "default": "music_v1", "description": "Music model id."},
                    "seed": {"type": "integer", "minimum": 0, "maximum": 2147483647, "description": "Random seed; cannot be used with `prompt`."},
                    "force_instrumental": {"type": "boolean", "default": False, "description": "Guarantee an instrumental result."},
                    "finetune_id": {"type": "string", "maxLength": 100, "description": "Finetune id to apply."},
                    "finetune_strength": {"type": "number", "maximum": 2.0, "default": 1.0, "description": "How strongly the finetune influences the generation."},
                    "use_phonetic_names": {"type": "boolean", "default": False, "description": "Spell proper names phonetically in the lyrics."},
                    "respect_sections_durations": {"type": "boolean", "default": True, "description": "How strictly composition-plan section durations are enforced."},
                    "store_for_inpainting": {"type": "boolean", "default": False, "description": "Store the generated song for inpainting."},
                    "sign_with_c2pa": {"type": "boolean", "default": False, "description": "Sign the generated song with C2PA; mp3 only."},
                },
            },
            "ElevenLabsMusicPrompt": {
                "type": "object",
                "additionalProperties": True,
                "required": ["positive_global_styles", "negative_global_styles", "sections"],
                "description": "Structured music prompt (deprecated in favor of `composition_plan`).",
                "properties": {
                    "positive_global_styles": {"type": "array", "maxItems": 50, "items": {"type": "string"}, "description": "Styles that should be present across the whole song."},
                    "negative_global_styles": {"type": "array", "maxItems": 50, "items": {"type": "string"}, "description": "Styles that should not be present."},
                    "sections": {"type": "array", "maxItems": 30, "items": {"type": "object", "additionalProperties": True}, "description": "Song sections."},
                },
            },
            "ElevenLabsCompositionPlan": {
                "type": "object",
                "additionalProperties": True,
                "required": ["chunks"],
                "description": "Composition plan for the music_v2 and music_v2_5 models.",
                "properties": {
                    "chunks": {"type": "array", "maxItems": 30, "items": {"type": "object", "additionalProperties": True}, "description": "Chunks that make up the generation."},
                },
            },
            "ProviderGeneratedMedia": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "id": {"type": "string", "description": "Generated asset identifier."},
                    "url": {"type": "string", "description": "Generated asset URL."},
                    "uri": {"type": "string", "description": "Provider asset URI."},
                    "mime_type": {"type": "string", "description": "Asset MIME type."},
                    "width": {"type": "integer", "description": "Asset width in pixels."},
                    "height": {"type": "integer", "description": "Asset height in pixels."},
                    "duration": {"type": "number", "description": "Asset duration in seconds for audio or video."},
                    "metadata": {"$ref": "#/components/schemas/ProviderGeneratedMediaMetadata"},
                },
            },
            "ProviderTaskError": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "code": {"type": "string", "description": "Provider error code."},
                    "message": {"type": "string", "description": "Provider error message."},
                    "type": {"type": "string", "description": "Provider error type."},
                },
            },
            "ArkImageSource": {
                "type": "object",
                "additionalProperties": True,
                "required": ["url"],
                "description": "Ark image content source.",
                "properties": {
                    "url": {"type": "string", "description": "Image URL, `data:image/<format>;base64,<data>` payload, or `asset://<id>` asset reference."},
                },
            },
            "ArkVideoSource": {
                "type": "object",
                "additionalProperties": True,
                "required": ["url"],
                "description": "Ark video content source.",
                "properties": {
                    "url": {"type": "string", "description": "Video URL or `asset://<id>` asset reference."},
                },
            },
            "ArkAudioSource": {
                "type": "object",
                "additionalProperties": True,
                "required": ["url"],
                "description": "Ark audio content source.",
                "properties": {
                    "url": {"type": "string", "description": "Audio URL, `data:audio/<format>;base64,<data>` payload, or `asset://<id>` asset reference."},
                },
            },
            "ArkDraftTask": {
                "type": "object",
                "additionalProperties": True,
                "required": ["id"],
                "description": "Ark draft video task reference used to promote a preview video into a final video.",
                "properties": {
                    "id": {"type": "string", "description": "Draft video task id returned by an earlier create call with `draft: true`."},
                },
            },
            "ArkContentPart": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "description": (
                    "One Ark content part. `type` selects the required member: `text` requires `text`; "
                    "`image_url`, `video_url`, and `audio_url` require the matching source object; "
                    "`draft_task` requires `draft_task`."
                ),
                "properties": self._ark_content_part_properties(),
            },
            "VolcengineContentPart": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "description": (
                    "One Volcengine Ark content part. `type` selects the required member: `text` requires `text`; "
                    "`image_url`, `video_url`, and `audio_url` require the matching source object; "
                    "`draft_task` requires `draft_task`."
                ),
                "properties": self._ark_content_part_properties(),
            },
            "ArkWebSearchTool": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "description": "Ark tool configuration.",
                "properties": {
                    "type": {
                        "type": "string",
                        "enum": ["web_search"],
                        "description": "Tool type; `web_search` lets the model decide whether to search the web.",
                    },
                },
            },
            "ArkImageGenerationData": {
                "type": "object",
                "additionalProperties": True,
                "description": "One generated image record returned by Ark.",
                "properties": {
                    "url": {"type": "string", "description": "Download URL, returned when `response_format` is `url`."},
                    "b64_json": {"type": "string", "description": "Base64 image data, returned when `response_format` is `b64_json`."},
                    "size": {"type": "string", "description": "Image size as `<width>x<height>` in pixels."},
                    "output_format": {"type": "string", "enum": ["png", "jpeg"], "description": "Actual output image format."},
                    "z_index": {"type": "integer", "description": "Layer stacking index in layer-decomposition mode; the base image is 0."},
                    "name": {"type": "string", "description": "Layer name in layer-decomposition mode."},
                    "description": {"type": "string", "description": "Layer description in layer-decomposition mode."},
                    "bounding_box": {
                        "type": "object",
                        "additionalProperties": True,
                        "description": "Layer bounding box in layer-decomposition mode.",
                        "properties": {
                            "absolute": {
                                "type": "array",
                                "items": {"type": "integer"},
                                "minItems": 4,
                                "maxItems": 4,
                                "description": "Absolute pixel coordinates `[left, top, right, bottom]` in the base image.",
                            },
                            "normalized": {
                                "type": "array",
                                "items": {"type": "integer"},
                                "minItems": 4,
                                "maxItems": 4,
                                "description": "Normalized coordinates `[left, top, right, bottom]` on the [0, 1000] integer scale.",
                            },
                        },
                    },
                    "error": {
                        "allOf": [{"$ref": "#/components/schemas/ProviderTaskError"}],
                        "description": "Per-image failure details in grouped-image mode; other images are unaffected.",
                    },
                },
            },
            "ArkImageUsage": {
                "type": "object",
                "additionalProperties": True,
                "description": "Ark image generation usage.",
                "properties": {
                    "generated_images": {"type": "integer", "description": "Number of successfully generated images; failed images are not billed."},
                    "input_images": {"type": "integer", "description": "Number of input images sent to the model."},
                    "output_tokens": {"type": "integer", "description": "Output tokens billed, computed as sum(width x height) / 256."},
                    "total_tokens": {"type": "integer", "description": "Total tokens for the request; input tokens are not counted, so it equals `output_tokens`."},
                    "tool_usage": {
                        "allOf": [{"$ref": "#/components/schemas/ArkVideoToolUsage"}],
                        "description": "Tool usage for the request.",
                    },
                },
            },
            "ArkVideoTaskContent": {
                "type": "object",
                "additionalProperties": True,
                "description": "Video output content of an Ark content generation task.",
                "properties": {
                    "video_url": {"type": "string", "description": "Generated video URL; valid for 24 hours."},
                    "last_frame_url": {"type": "string", "description": "Last frame image URL; returned only when `return_last_frame` was true."},
                },
            },
            "ArkVideoToolUsage": {
                "type": "object",
                "additionalProperties": True,
                "description": "Ark tool usage counters.",
                "properties": {
                    "web_search": {"type": "integer", "description": "Number of web search calls made; 0 means the tool was not used."},
                },
            },
            "ArkVideoUsage": {
                "type": "object",
                "additionalProperties": True,
                "description": "Ark video generation token usage.",
                "properties": {
                    "completion_tokens": {"type": "integer", "description": "Output tokens billed for the generated video."},
                    "total_tokens": {"type": "integer", "description": "Total tokens; input tokens are not counted, so it equals `completion_tokens`."},
                    "tool_usage": {
                        "allOf": [{"$ref": "#/components/schemas/ArkVideoToolUsage"}],
                        "description": "Tool usage for the request.",
                    },
                },
            },
            "VolcengineContentGenerationTaskCreateRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model", "content"],
                "description": "Volcengine Ark video generation task creation request (`POST /api/v3/contents/generations/tasks`).",
                "properties": self._ark_video_create_properties("Volcengine Ark", "VolcengineContentPart"),
            },
            "VolcengineContentGenerationTaskCreateResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Volcengine Ark video generation task creation response.",
                "properties": {
                    "id": {"type": "string", "description": "Created task id; poll `GET /api/v3/contents/generations/tasks/{task_id}` for its result."},
                },
            },
            "VolcengineContentGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Volcengine Ark video generation task state returned by the query endpoint.",
                "properties": self._ark_video_task_properties("Volcengine Ark"),
            },
            "SunoMusicGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "properties": {
                    "prompt": {"type": "string", "description": "Lyrics or text prompt for music generation."},
                    "model": {"type": "string", "description": "Suno-compatible model identifier."},
                    "title": {"type": "string", "description": "Requested song title."},
                    "tags": {"type": "string", "description": "Musical style tags."},
                    "negative_tags": {"type": "string", "description": "Musical styles to avoid."},
                    "duration": {"type": "number", "description": "Requested duration in seconds."},
                    "callback_url": {"type": "string", "description": "Optional callback URL."},
                },
            },
            "SunoMusicGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "task_id": {"type": "string", "description": "Suno task identifier."},
                    "id": {"type": "string", "description": "Suno task identifier."},
                    "status": {"type": "string", "description": "Task status."},
                    "created_at": {"type": "string", "description": "Task creation timestamp."},
                },
            },
            "SunoMusicGenerationTaskResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "task_id": {"type": "string", "description": "Suno task identifier."},
                    "id": {"type": "string", "description": "Suno task identifier."},
                    "status": {"type": "string", "description": "Task status."},
                    "title": {"type": "string", "description": "Generated song title."},
                    "tracks": {"type": "array", "items": {"$ref": "#/components/schemas/SunoMusicTrack"}, "description": "Generated music tracks."},
                    "error": {"$ref": "#/components/schemas/ProviderTaskError"},
                    "created_at": {"type": "string", "description": "Task creation timestamp."},
                    "updated_at": {"type": "string", "description": "Task update timestamp."},
                },
            },
            "SunoMusicTrack": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "id": {"type": "string", "description": "Track identifier."},
                    "title": {"type": "string", "description": "Track title."},
                    "audio_url": {"type": "string", "description": "Generated audio URL."},
                    "video_url": {"type": "string", "description": "Generated video URL when supplied."},
                    "image_url": {"type": "string", "description": "Cover image URL."},
                    "duration": {"type": "number", "description": "Track duration in seconds."},
                    "lyrics": {"type": "string", "description": "Generated lyrics."},
                },
            },
            "ElevenLabsSoundGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["text"],
                "description": "ElevenLabs sound-effect generation request (`POST /v1/sound-generation`).",
                "properties": {
                    "model_id": {"type": "string", "enum": ["eleven_text_to_sound_v2", "eleven_text_to_sound_v3"], "default": "eleven_text_to_sound_v2", "description": "Sound-effect model id."},
                    "text": {"type": "string", "description": "Text description of the sound effect to generate."},
                    "duration_seconds": {"type": "number", "minimum": 0.5, "maximum": 30, "description": "Requested duration in seconds; the model guesses when omitted."},
                    "prompt_influence": {"type": "number", "minimum": 0, "maximum": 1, "description": "How strongly the prompt influences the generated sound."},
                    "loop": {"type": "boolean", "default": False, "description": "Whether the sound effect should loop seamlessly."},
                },
            },
            "ElevenLabsSoundGenerationResponse": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "id": {"type": "string", "description": "ElevenLabs task identifier."},
                    "status": {"type": "string", "description": "Task status."},
                    "audio_url": {"type": "string", "description": "URL of the generated sound effect audio."},
                    "url": {"type": "string", "description": "Alias for the generated audio URL."},
                    "audio": {
                        "type": "object",
                        "description": "Nested audio descriptor when the provider returns one.",
                        "properties": {
                            "id": {"type": "string", "description": "Audio descriptor identifier."},
                            "url": {"type": "string", "description": "Audio descriptor URL."},
                        },
                    },
                },
            },
            "ElevenLabsVoiceSettings": {
                "type": "object",
                "additionalProperties": True,
                "description": "ElevenLabs per-request voice settings.",
                "properties": {
                    "stability": {"type": "number", "minimum": 0, "maximum": 1, "default": 0.5, "description": "Voice stability in [0, 1]; lower values widen the emotional range."},
                    "similarity_boost": {"type": "number", "minimum": 0, "maximum": 1, "default": 0.75, "description": "How closely the output adheres to the original voice in [0, 1]."},
                    "style": {"type": "number", "default": 0, "description": "Style exaggeration; non-zero values cost more compute and add latency."},
                    "use_speaker_boost": {"type": "boolean", "default": True, "description": "Boost similarity to the original speaker at a slightly higher latency."},
                    "speed": {"type": "number", "default": 1, "description": "Speech speed, where 1.0 is the stored voice speed."},
                    "clone_strength": {"type": "number", "minimum": 0, "maximum": 1, "description": "How closely the output matches professional voice clone samples in [0, 1]; applies only to v4 fine-tuned clones."},
                },
            },
            "ElevenLabsPronunciationDictionaryLocator": {
                "type": "object",
                "additionalProperties": True,
                "required": ["pronunciation_dictionary_id"],
                "description": "ElevenLabs pronunciation dictionary version locator.",
                "properties": {
                    "pronunciation_dictionary_id": {"type": "string", "description": "Pronunciation dictionary id."},
                    "version_id": {"type": "string", "description": "Dictionary version id; omit to use the latest version."},
                },
            },
            "ElevenLabsAudioEffects": {
                "type": "object",
                "additionalProperties": True,
                "description": "ElevenLabs audio effects applied to generated speech.",
                "properties": {
                    "filter_preset_id": {"type": "string", "description": "Filter preset id such as `phone` or `old_radio`."},
                    "distance": {"type": "number", "minimum": 0, "maximum": 1, "default": 0, "description": "Perceived speaker distance in [0, 1]."},
                    "environment_id": {"type": "string", "description": "Reverb environment id such as `small_room` or `hall`; forces stereo output."},
                    "background_noise_id": {"type": "string", "description": "Background noise bed id such as `cafe` or `keyboard`."},
                    "send_level": {"type": "number", "minimum": 0, "maximum": 1, "default": 1, "description": "How much of the voice feeds the reverb in [0, 1]; only applies when `environment_id` is set."},
                    "pan": {"type": "number", "minimum": -1, "maximum": 1, "default": 0, "description": "Voice stereo position from -1 (hard left) to 1 (hard right)."},
                },
            },
            "ElevenLabsTextToSpeechRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["text"],
                "description": "ElevenLabs text-to-speech request (`POST /v1/text-to-speech/{voice_id}`).",
                "properties": {
                    "text": {"type": "string", "description": "Text to synthesize into speech."},
                    "model_id": {"type": "string", "default": "eleven_multilingual_v2", "description": "Text-to-speech model id; the vendor default is `eleven_multilingual_v2`."},
                    "language_code": {"type": "string", "description": "ISO 639-1 language code used to enforce a language for the model and text normalization; ignored when the model does not support it."},
                    "voice_settings": {"allOf": [{"$ref": "#/components/schemas/ElevenLabsVoiceSettings"}], "description": "Voice settings that override the stored settings for this request only."},
                    "pronunciation_dictionary_locators": {"type": "array", "maxItems": 3, "items": {"$ref": "#/components/schemas/ElevenLabsPronunciationDictionaryLocator"}, "description": "Pronunciation dictionaries applied to the text in order; at most 3."},
                    "seed": {"type": "integer", "minimum": 0, "maximum": 4294967295, "description": "Best-effort deterministic sampling seed in [0, 4294967295]."},
                    "previous_text": {"type": "string", "description": "Text that preceded this request, used to keep concatenated generations continuous."},
                    "next_text": {"type": "string", "description": "Text that follows this request, used to keep concatenated generations continuous."},
                    "previous_request_ids": {"type": "array", "maxItems": 3, "items": {"type": "string"}, "description": "Request ids generated before this one, at most 3; takes precedence over `previous_text`."},
                    "next_request_ids": {"type": "array", "maxItems": 3, "items": {"type": "string"}, "description": "Request ids generated after this one, at most 3; takes precedence over `next_text`."},
                    "use_pvc_as_ivc": {"type": "boolean", "description": "Use the IVC version of a professional voice to improve expressiveness and reduce latency."},
                    "apply_text_normalization": {"type": "string", "enum": ["auto", "on", "off"], "default": "auto", "description": "Text normalization mode."},
                    "apply_language_text_normalization": {"type": "boolean", "default": False, "description": "Enable language text normalization; currently Japanese only and may add latency."},
                    "audio_effects": {"allOf": [{"$ref": "#/components/schemas/ElevenLabsAudioEffects"}], "description": "Audio effects applied to the generated speech."},
                },
            },
            "ElevenLabsTextToSpeechResponse": {
                "type": "object",
                "additionalProperties": {"$ref": "#/components/schemas/ProviderJsonValue"},
                "properties": {
                    "id": {"type": "string", "description": "ElevenLabs task identifier."},
                    "status": {"type": "string", "description": "Task status."},
                    "audio_url": {"type": "string", "description": "URL of the synthesized speech audio."},
                    "url": {"type": "string", "description": "Alias for the synthesized audio URL."},
                },
            },
            "ElevenLabsVoiceAddRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["name", "files"],
                "description": "ElevenLabs instant voice cloning request (`POST /v1/voices/add`); the vendor accepts a multipart/form-data body.",
                "properties": {
                    "name": {"type": "string", "description": "Display name stored with the cloned voice."},
                    "files": {"type": "array", "minItems": 1, "items": {"type": "string", "format": "binary"}, "description": "Audio samples used to clone the voice; clean speech without music or second speakers."},
                    "description": {"type": "string", "description": "Optional description stored with the cloned voice."},
                    "remove_background_noise": {"type": "boolean", "default": False, "description": "Ask the vendor to denoise the samples before cloning."},
                    "labels": {"type": "object", "additionalProperties": {"type": "string"}, "description": "Optional vendor labels attached to the cloned voice."},
                },
            },
            "ElevenLabsVoiceAddResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["voice_id"],
                "description": "ElevenLabs instant voice cloning response.",
                "properties": {
                    "voice_id": {"type": "string", "description": "Identifier of the cloned voice; use it as the `voice_id` path parameter on text-to-speech."},
                    "requires_verification": {"type": "boolean", "description": "Whether the vendor still requires verification before the voice can be used."},
                },
            },
            "KlingVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "properties": {
                    "prompt": {"type": "string", "description": "Video prompt sent to the Kling-compatible provider."},
                    "model": {"type": "string", "description": "Kling model identifier."},
                    "image": {"type": "string", "description": "Optional source image URL or asset reference."},
                    "image_tail": {"type": "string", "description": "Optional ending image URL or asset reference."},
                    "negative_prompt": {"type": "string", "description": "Negative prompt."},
                    "cfg_scale": {"type": "number", "description": "Prompt guidance scale."},
                    "mode": {"type": "string", "description": "Generation mode."},
                    "duration": {"type": "integer", "description": "Requested video duration in seconds."},
                    "aspect_ratio": {"type": "string", "description": "Requested aspect ratio."},
                    "callback_url": {"type": "string", "description": "Optional callback URL."},
                },
            },
            "KlingImageToVideoRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["image"],
                "properties": {
                    "image": {"type": "string", "description": "Required source image URL or asset reference for image-to-video."},
                    "prompt": {"type": "string", "description": "Optional motion prompt for the source image."},
                    "model": {"type": "string", "description": "Kling model identifier."},
                    "image_tail": {"type": "string", "description": "Optional ending image URL or asset reference."},
                    "negative_prompt": {"type": "string", "description": "Negative prompt."},
                    "cfg_scale": {"type": "number", "description": "Prompt guidance scale."},
                    "mode": {"type": "string", "description": "Generation mode."},
                    "duration": {"type": "integer", "description": "Requested video duration in seconds."},
                    "aspect_ratio": {"type": "string", "description": "Requested aspect ratio."},
                    "callback_url": {"type": "string", "description": "Optional callback URL."},
                },
            },
            "KlingVideoGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "properties": video_task_properties,
            },
            "KlingAvatarCreateRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["human_image"],
                "properties": {
                    "model_name": {"type": "string", "description": "Kling avatar model id, for example kling-ai-avatar-v2."},
                    "human_image": {"type": "string", "description": "Character image URL driving the digital human."},
                    "prompt": {"type": "string", "description": "Optional expression or performance description for the avatar."},
                    "voice_mode": {"type": "string", "description": "Voice input mode, for example audio or tts."},
                    "audio_url": {"type": "string", "description": "Driving audio URL used when voice_mode is audio."},
                    "text": {"type": "string", "description": "Driving speech text used when voice_mode is tts."},
                    "voice_id": {"type": "string", "description": "Optional voice id for the tts mode."},
                    "voice_language": {"type": "string", "description": "Optional speech language for the tts mode."},
                    "callback_url": {"type": "string", "description": "Optional callback URL."},
                },
            },
            "KlingMotionControlRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["image", "video"],
                "properties": {
                    "model_name": {"type": "string", "description": "Kling model id, for example kling-v2-6 or kling-v3."},
                    "prompt": {"type": "string", "description": "Optional text prompt for global or local motion control."},
                    "image": {"type": "string", "description": "Character image URL whose person performs the motion."},
                    "video": {"type": "string", "description": "Motion reference video URL (single-person performance, 3-30 seconds)."},
                    "callback_url": {"type": "string", "description": "Optional callback URL."},
                },
            },
            "KlingElementReference": {
                "type": "object",
                "additionalProperties": True,
                "required": ["element_id"],
                "description": "Reference to a subject in the Kling element library.",
                "properties": {
                    "element_id": {"type": "integer", "description": "Kling subject id from the element library."},
                },
            },
            "KlingWatermarkInfo": {
                "type": "object",
                "additionalProperties": True,
                "description": "Watermark configuration for a Kling generation.",
                "properties": {
                    "enabled": {"type": "boolean", "default": False, "description": "When true the vendor also produces a watermarked result."},
                },
            },
            "KlingImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["prompt"],
                "description": "Kling image generation request (`POST /v1/images/generations`).",
                "properties": {
                    "model_name": {"type": "string", "enum": ["kling-v2-1", "kling-v3"], "default": "kling-v3", "description": "Kling image model name; the vendor default is `kling-v3`."},
                    "prompt": {"type": "string", "description": "Positive prompt; at most 2500 characters."},
                    "negative_prompt": {"type": "string", "description": "Negative prompt."},
                    "image": {"type": "string", "description": "Reference image URL or Base64 string without a data-URL prefix."},
                    "image_reference": {"type": "string", "enum": ["subject", "face"], "description": "How the reference image is used."},
                    "image_fidelity": {"type": "number", "default": 0.5, "description": "Reference strength for the uploaded image; vendor default 0.5."},
                    "human_fidelity": {"type": "number", "default": 0.45, "description": "Face similarity strength; vendor default 0.45."},
                    "element_list": {"type": "array", "items": {"$ref": "#/components/schemas/KlingElementReference"}, "description": "Subject references from the Kling element library."},
                    "resolution": {"type": "string", "enum": ["1k", "2k"], "default": "1k", "description": "Output resolution tier."},
                    "n": {"type": "integer", "default": 1, "description": "Number of images to generate."},
                    "aspect_ratio": {"type": "string", "enum": ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9"], "default": "16:9", "description": "Output aspect ratio."},
                    "watermark_info": {"allOf": [{"$ref": "#/components/schemas/KlingWatermarkInfo"}], "description": "Watermark configuration."},
                    "callback_url": {"type": "string", "description": "Callback URL notified when the task changes state."},
                    "external_task_id": {"type": "string", "description": "Caller-supplied task id, unique per account."},
                },
            },
            "KlingImageTaskData": {
                "type": "object",
                "additionalProperties": True,
                "description": "Kling image task record.",
                "properties": {
                    "task_id": {"type": "string", "description": "Kling task id."},
                    "task_status": {"type": "string", "enum": ["submitted", "processing", "succeed", "failed"], "description": "Task status."},
                    "task_status_msg": {"type": "string", "description": "Failure reason or status detail."},
                    "task_info": {"type": "object", "additionalProperties": True, "description": "Creation parameters echoed back by Kling."},
                    "created_at": {"type": "integer", "description": "Creation time as a Unix timestamp in milliseconds."},
                    "updated_at": {"type": "integer", "description": "Last update time as a Unix timestamp in milliseconds."},
                    "task_result": {"allOf": [{"$ref": "#/components/schemas/KlingImageTaskResult"}], "description": "Generated images; present once the task succeeds."},
                },
            },
            "KlingImageTaskResult": {
                "type": "object",
                "additionalProperties": True,
                "description": "Kling image task output.",
                "properties": {
                    "images": {"type": "array", "items": {"$ref": "#/components/schemas/KlingImageResult"}, "description": "Generated images."},
                },
            },
            "KlingImageResult": {
                "type": "object",
                "additionalProperties": True,
                "description": "One generated Kling image.",
                "properties": {
                    "index": {"type": "integer", "description": "Zero-based image index within the task."},
                    "url": {"type": "string", "description": "Image URL; Kling retains results for 30 days."},
                },
            },
            "KlingImageGenerationTask": {
                "type": "object",
                "additionalProperties": True,
                "description": "Kling image task envelope returned by the create and query endpoints.",
                "properties": {
                    "code": {"type": "integer", "description": "Kling business status code; 0 means success."},
                    "message": {"type": "string", "description": "Kling status message."},
                    "request_id": {"type": "string", "description": "Kling request identifier."},
                    "data": {"allOf": [{"$ref": "#/components/schemas/KlingImageTaskData"}], "description": "Task record."},
                },
            },
            "VolcengineImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "Volcengine Ark image generation request (`POST /api/v3/images/generations`).",
                "properties": self._ark_image_request_properties("Volcengine Ark"),
            },
            "VolcengineImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "description": "Volcengine Ark image generation response.",
                "properties": self._ark_image_response_properties("Volcengine Ark"),
            },
            "GeminiImageGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["instances"],
                "properties": {
                    "instances": {"type": "array", "minItems": 1, "items": {"type": "object", "additionalProperties": True, "required": ["prompt"], "properties": {"prompt": {"type": "string", "description": "Image prompt sent to the Gemini image model."}, "image": {"type": "object", "additionalProperties": True, "description": "Optional reference image (bytesBase64Encoded envelope)."}}}, "description": "Generation instances."},
                    "parameters": {"type": "object", "additionalProperties": True, "properties": {"sampleCount": {"type": "integer", "description": "Number of images to generate."}, "aspectRatio": {"type": "string", "description": "Requested aspect ratio."}, "personGeneration": {"type": "string", "description": "Person generation policy."}}, "description": "Generation tuning parameters."},
                },
            },
            "GeminiImageGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "predictions": {"type": "array", "items": {"type": "object", "additionalProperties": True, "properties": {"bytesBase64Encoded": {"type": "string", "description": "Base64-encoded image bytes."}, "mimeType": {"type": "string", "description": "Image MIME type."}, "uri": {"type": "string", "description": "Hosted image URI."}, "gcsUri": {"type": "string", "description": "Cloud Storage image URI."}}}, "description": "Generated image predictions."},
                    "error": {"type": "object", "additionalProperties": True, "properties": {"code": {"type": "integer", "description": "Vendor error code."}, "message": {"type": "string", "description": "Vendor error message."}}, "description": "Vendor error envelope."},
                },
            },
            "GeminiVideoGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["instances"],
                "properties": {
                    "instances": {"type": "array", "minItems": 1, "items": {"type": "object", "additionalProperties": True, "required": ["prompt"], "properties": {"prompt": {"type": "string", "description": "Video prompt sent to the Veo model."}, "image": {"type": "object", "additionalProperties": True, "description": "Optional reference image (bytesBase64Encoded envelope)."}}}, "description": "Generation instances."},
                    "parameters": {"type": "object", "additionalProperties": True, "properties": {"aspectRatio": {"type": "string", "description": "Requested aspect ratio."}, "durationSeconds": {"type": "integer", "description": "Requested video duration in seconds."}, "personGeneration": {"type": "string", "description": "Person generation policy."}}, "description": "Generation tuning parameters."},
                },
            },
            "GeminiVideoOperation": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "name": {"type": "string", "description": "Long-running operation resource name, for example models/veo-3.1-generate-preview/operations/op-1."},
                    "done": {"type": "boolean", "description": "Whether the operation finished."},
                    "response": {
                        "type": "object",
                        "additionalProperties": True,
                        "properties": {
                            "generateVideoResponse": {
                                "type": "object",
                                "additionalProperties": True,
                                "properties": {
                                    "generatedSamples": {
                                        "type": "array",
                                        "items": {
                                            "type": "object",
                                            "additionalProperties": True,
                                            "properties": {
                                                "video": {
                                                    "type": "object",
                                                    "additionalProperties": True,
                                                    "properties": {
                                                        "uri": {"type": "string", "description": "Generated video URI."},
                                                        "url": {"type": "string", "description": "Generated video URL."},
                                                    },
                                                },
                                                "gcsUri": {"type": "string", "description": "Cloud Storage video URI."},
                                                "uri": {"type": "string", "description": "Generated video URI."},
                                                "url": {"type": "string", "description": "Generated video URL."},
                                            },
                                        },
                                        "description": "Generated video samples.",
                                    },
                                    "videos": {"type": "array", "items": {"type": "object", "additionalProperties": True}, "description": "Additional generated video samples envelope."},
                                    "raiMediaFilteredReasons": {"type": "array", "items": {"type": "string"}, "description": "Safety-filter failure reasons when no media is returned."},
                                },
                            },
                        },
                        "description": "Finished operation response.",
                    },
                    "error": {
                        "type": "object",
                        "additionalProperties": True,
                        "properties": {
                            "code": {"type": "integer", "description": "Vendor error code."},
                            "message": {"type": "string", "description": "Vendor error message."},
                        },
                        "description": "Vendor error envelope.",
                    },
                },
            },
            "TypeSafeQuestion": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type", "instructions"],
                "properties": {
                    "type": self._string_schema("Question primitive: choice picks one of the declared options, score rates the state against ordered levels, and noul answers a true-or-false judgment as a probability.", enum=["choice", "score", "noul"]),
                    "instructions": self._string_schema("The single judgment this question asks for. Questions are evaluated independently against the same state, so each instruction should carry exactly one atomic judgment."),
                    "criteria": self._json_value_schema("Answer space the question is scored against: a map of option to description for a choice question of up to 255 options, or an ordered array of level descriptions for a score question, written as situations rather than degrees. A noul question needs no criteria."),
                },
            },
            "TypeSafeAnswer": {
                "type": "object",
                "additionalProperties": True,
                "required": ["type"],
                "properties": {
                    "type": self._string_schema("Question primitive that produced this answer.", enum=["choice", "score", "noul"]),
                    "choice": self._string_schema("Option selected for a choice question."),
                    "probabilities": self._number_map_schema("Probability assigned to each candidate answer of a choice question, keyed by option."),
                    "score": self._number_schema("Position on the score question's ordered levels. The value can fall between two levels."),
                    "legend": {"type": "object", "additionalProperties": {"type": "string"}, "description": "Maps each score level index to the level description declared by the question."},
                    "noul": {"type": "number", "minimum": 0, "maximum": 1, "description": "Probability that a noul question is true: near 1 is a strong yes, near 0 a strong no, and near 0.5 means the state does not decide it."},
                    "confidence": {"type": "number", "minimum": 0, "maximum": 1, "description": "Probability mass concentrated on the reported answer. Reported for choice and score answers; a noul answer carries none."},
                },
            },
            "TypeSafeUsage": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "input_tokens": self._integer_schema("Input token count. System One bills on input tokens."),
                    "output_tokens": self._integer_schema("Output token count reported by the endpoint."),
                },
            },
            "TypeSafeSystemOneRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["state", "questions"],
                "properties": {
                    "state": self._json_value_schema("Context the questions are evaluated against: a text string, an array of text values, or a JSON object whose fields the instructions can reference by dot path."),
                    "questions": {"type": "object", "additionalProperties": {"$ref": "#/components/schemas/TypeSafeQuestion"}, "description": "Typed questions keyed by a caller-chosen question id. Every question is evaluated against the same state in parallel and in isolation."},
                    "model": self._string_schema("Model name to evaluate with. Cloud Router selects the routed catalog model for the request; sending a name here overrides it. Versioned ids such as jev-1.13.0 are accepted alongside the published aliases."),
                },
            },
            "TypeSafeSystemOneResponse": {
                "type": "object",
                "additionalProperties": True,
                "required": ["answers"],
                "properties": {
                    "answers": {"type": "object", "additionalProperties": {"$ref": "#/components/schemas/TypeSafeAnswer"}, "description": "One typed answer per requested question, keyed by the same question id that was sent."},
                    "model": self._string_schema("Versioned model id that answered the request, so callers can log which release produced each result."),
                    "usage": {"$ref": "#/components/schemas/TypeSafeUsage"},
                },
            },
            "MiniMaxMusicGenerationRequest": {
                "type": "object",
                "additionalProperties": True,
                "required": ["model"],
                "description": "MiniMax music generation request (`POST /v1/music_generation`).",
                "properties": {
                    "model": {"type": "string", "enum": ["music-3.0", "music-2.6", "music-cover", "music-3.0-free", "music-2.6-free", "music-cover-free"], "description": "Music model name."},
                    "prompt": {"type": "string", "maxLength": 2000, "description": "Style, mood, or scene description for the generated music."},
                    "lyrics": {"type": "string", "minLength": 1, "maxLength": 3500, "description": "Lyrics with structure tags such as [Verse] and [Chorus]."},
                    "stream": {"type": "boolean", "default": False, "description": "Stream the generated audio back instead of returning one payload."},
                    "output_format": {"type": "string", "enum": ["url", "hex"], "default": "hex", "description": "Audio delivery format; streaming supports only `hex`."},
                    "is_instrumental": {"type": "boolean", "default": False, "description": "Generate instrumental music without vocals."},
                    "lyrics_optimizer": {"type": "boolean", "default": False, "description": "Let the model generate lyrics from the prompt when lyrics are empty."},
                    "audio_setting": {"allOf": [{"$ref": "#/components/schemas/MiniMaxMusicAudioSetting"}], "description": "Audio output configuration."},
                    "audio_url": {"type": "string", "description": "Reference audio URL for `music-cover` models; exactly one of `audio_url` or `audio_base64`."},
                    "audio_base64": {"type": "string", "description": "Base64 reference audio for `music-cover` models; exactly one of `audio_url` or `audio_base64`."},
                    "cover_feature_id": {"type": "string", "description": "Feature id from the Music Cover Preprocess API; mutually exclusive with the reference audio fields."},
                },
            },
            "MiniMaxMusicAudioSetting": {
                "type": "object",
                "additionalProperties": True,
                "description": "MiniMax music audio output configuration.",
                "properties": {
                    "sample_rate": {"type": "integer", "enum": [16000, 24000, 32000, 44100], "description": "Output sample rate."},
                    "bitrate": {"type": "integer", "enum": [32000, 64000, 128000, 256000], "description": "Output bitrate."},
                    "format": {"type": "string", "enum": ["mp3", "wav", "pcm"], "description": "Output container format."},
                },
            },
            "MiniMaxMusicGenerationResponse": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "base_resp": {"$ref": "#/components/schemas/MiniMaxMusicBaseResp"},
                    "data": {"$ref": "#/components/schemas/MiniMaxMusicData"},
                    "trace_id": {"type": "string", "description": "MiniMax trace identifier."},
                },
            },
            "MiniMaxMusicBaseResp": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "status_code": {"type": "integer", "description": "MiniMax status code; 0 means success."},
                    "status_msg": {"type": "string", "description": "MiniMax status message."},
                },
            },
            "MiniMaxMusicData": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "status": {"type": "integer", "description": "MiniMax task status: 1 means in progress, 2 means finished."},
                    "audio": {"type": "string", "description": "Generated audio URL when output_format is url, otherwise hex-encoded audio."},
                    "extra_info": {"$ref": "#/components/schemas/MiniMaxMusicExtraInfo"},
                },
            },
            "MiniMaxMusicExtraInfo": {
                "type": "object",
                "additionalProperties": True,
                "properties": {
                    "music_duration": {"type": "number", "description": "Generated music duration in seconds."},
                    "music_sample_rate": {"type": "integer", "description": "Generated audio sample rate."},
                    "music_channel": {"type": "integer", "description": "Generated audio channel count."},
                    "bitrate": {"type": "integer", "description": "Generated audio bitrate."},
                    "music_size": {"type": "integer", "description": "Generated audio size in bytes."},
                },
            },
        }

    def _pixverse_envelope_properties(self) -> dict[str, Any]:
        return {
            "ErrCode": {"type": "integer", "description": "PixVerse business result code; a nonzero code indicates failure even with HTTP 200."},
            "ErrMsg": {"type": "string", "description": "PixVerse response message."},
            "Resp": {"allOf": [{"$ref": "#/components/schemas/PixverseTaskResp"}], "description": "Task payload."},
            "Error": {"allOf": [{"$ref": "#/components/schemas/PixverseErrorDetail"}], "description": "Supplemental error details when available."},
        }

    def _vidu_video_request_properties(self) -> dict[str, Any]:
        return {
            "model": {"type": "string", "description": "Vidu model name accepted by the upstream account."},
            "prompt": {"type": "string", "description": "Text prompt sent to the Vidu API."},
            "duration": {"type": "integer", "description": "Requested video duration in seconds when supported by the selected Vidu model."},
            "aspect_ratio": {"type": "string", "description": "Requested output aspect ratio."},
            "resolution": {"type": "string", "description": "Requested output resolution when supported."},
            "audio": {"type": "boolean", "description": "Whether Vidu produces synchronized audio."},
            "seed": {"type": "integer", "format": "int64", "description": "Optional deterministic seed."},
            "payload": {"type": "string", "maxLength": 1048576, "description": "Opaque payload forwarded to Vidu and echoed back by task queries."},
            "off_peak": {"type": "boolean", "description": "Off-peak generation at a lower price; completed within 48 hours."},
            "watermark": {"type": "boolean", "description": "Whether the output carries the Vidu watermark."},
            "wm_position": {"type": "integer", "minimum": 1, "maximum": 4, "description": "Watermark position: 1 top-right, 2 top-left, 3 bottom-right, 4 bottom-left."},
            "wm_url": {"type": "string", "description": "Custom watermark image URL."},
            "meta_data": {"type": "string", "description": "JSON metadata string forwarded to Vidu."},
            "callback_url": {"type": "string", "description": "Optional callback URL sent to Vidu."},
        }

    # Volcengine Ark and ByteDance Ark expose the same official protocol
    # (`/api/v3/contents/generations/tasks` for video and
    # `/api/v3/images/generations` for images), so both vendor schemas are
    # assembled from one property builder. Field names, enums, bounds, and
    # defaults below are transcribed from the official reference pages:
    #   create video task: https://docs.volcengine.com/docs/ark/create-video-generation-task-api
    #   query video task:  https://docs.volcengine.com/docs/ark/get-video-generation-task-api
    #   image generation:  https://docs.volcengine.com/docs/ark/image-generation-api
    # Keep this builder as the single edit point when the vendor adds a field;
    # never patch a published schema by hand.
    ARK_VIDEO_CREATE_FIELDS = (
        "model",
        "content",
        "omni_reference_task_type",
        "resolution",
        "ratio",
        "duration",
        "frames",
        "generate_audio",
        "watermark",
        "output_format",
        "seed",
        "camera_fixed",
        "return_last_frame",
        "draft",
        "service_tier",
        "callback_url",
        "execution_expires_after",
        "priority",
        "safety_identifier",
        "tools",
    )

    def _ark_content_part_properties(self) -> dict[str, Any]:
        return {
            "type": {
                "type": "string",
                "enum": ["text", "image_url", "video_url", "audio_url", "draft_task"],
                "description": "Content part type.",
            },
            "text": {"type": "string", "description": "Text prompt; required when `type` is `text`."},
            "image_url": {
                "allOf": [{"$ref": "#/components/schemas/ArkImageSource"}],
                "description": "Image source; required when `type` is `image_url`.",
            },
            "video_url": {
                "allOf": [{"$ref": "#/components/schemas/ArkVideoSource"}],
                "description": "Video source; required when `type` is `video_url`.",
            },
            "audio_url": {
                "allOf": [{"$ref": "#/components/schemas/ArkAudioSource"}],
                "description": "Audio source; required when `type` is `audio_url`.",
            },
            "draft_task": {
                "allOf": [{"$ref": "#/components/schemas/ArkDraftTask"}],
                "description": "Draft task reference; required when `type` is `draft_task`.",
            },
            "role": {
                "type": "string",
                "enum": ["first_frame", "last_frame", "reference_image", "reference_video", "reference_audio"],
                "description": (
                    "Media position or purpose. Images: `first_frame` (optionally omitted for a single "
                    "first frame), `last_frame` (required for first/last-frame tasks), or `reference_image`. "
                    "Videos must use `reference_video`; audio must use `reference_audio`."
                ),
            },
        }

    def _ark_video_create_properties(self, vendor: str, content_part_schema: str = "ArkContentPart") -> dict[str, Any]:
        return {
            "model": {
                "type": "string",
                "description": f"{vendor} video model id or endpoint id, for example doubao-seedance-2-5-260628.",
            },
            "content": {
                "type": "array",
                "items": {"$ref": f"#/components/schemas/{content_part_schema}"},
                "description": "Ordered input content parts: a text prompt plus optional images, videos, audio, or a draft task id.",
            },
            "omni_reference_task_type": {
                "type": "string",
                "enum": ["auto", "reference", "edit", "extend"],
                "default": "auto",
                "description": (
                    "Omni-reference task type guidance. `auto` lets the model decide; `reference` generates from "
                    "reference media; `edit` requires at least one reference video, ratio `adaptive`, and "
                    "duration `-1`; `extend` requires at least one reference video and ratio `adaptive`."
                ),
            },
            "resolution": {
                "type": "string",
                "enum": ["480p", "720p", "1080p", "4k"],
                "description": "Output resolution tier. The allowed tiers depend on the selected model.",
            },
            "ratio": {
                "type": "string",
                "enum": ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9", "adaptive"],
                "description": "Output aspect ratio; `adaptive` follows the task type and the input media.",
            },
            "duration": {
                "type": "integer",
                "minimum": -1,
                "description": (
                    "Output duration in whole seconds. `-1` lets the model choose within the model range. "
                    "Model ranges: Seedance 2.5 [4, 30], Seedance 2.0 [4, 15], Seedance 1.0 pro [2, 12]. "
                    "Mutually exclusive with `frames`; `frames` wins when both are sent."
                ),
            },
            "frames": {
                "type": "integer",
                "minimum": 29,
                "maximum": 289,
                "description": (
                    "Output frame count, which allows fractional-second durations (frames = seconds x 24). "
                    "Every integer in [29, 289] that satisfies 25 + 4n is accepted. Only Seedance 1.0 pro and "
                    "1.0 pro fast support this field; `frames` wins over `duration`."
                ),
            },
            "generate_audio": {
                "type": "boolean",
                "default": True,
                "description": "When true the generated video carries audio synchronized with the picture.",
            },
            "watermark": {
                "type": "boolean",
                "default": False,
                "description": "When true the vendor adds its AI-generated watermark to the video.",
            },
            "output_format": {
                "type": "string",
                "enum": ["mp4", "mov"],
                "default": "mp4",
                "description": "Container format of the generated video; `mov` keeps a higher color precision for post-production.",
            },
            "seed": {
                "type": "integer",
                "minimum": -1,
                "maximum": 2147483647,
                "default": -1,
                "description": "Random seed in [-1, 2147483647]; `-1` uses a random seed.",
            },
            "camera_fixed": {
                "type": "boolean",
                "default": False,
                "description": "When true the vendor appends a fixed-camera instruction to the prompt. Not supported for reference-image tasks.",
            },
            "return_last_frame": {
                "type": "boolean",
                "default": False,
                "description": "When true the poll response also carries the last frame image URL (`content.last_frame_url`).",
            },
            "draft": {
                "type": "boolean",
                "default": False,
                "description": "When true the task runs in draft mode and only produces a 480p preview video for review.",
            },
            "service_tier": {
                "type": "string",
                "enum": ["default", "flex"],
                "default": "default",
                "description": "Service tier: `default` online inference or `flex` offline inference at a lower price. Seedance 2.5 and 2.0 do not support `flex`.",
            },
            "callback_url": {
                "type": "string",
                "format": "uri",
                "description": "Callback URL that receives a POST request with the same body as the task query response whenever the task state changes.",
            },
            "execution_expires_after": {
                "type": "integer",
                "minimum": 3600,
                "maximum": 259200,
                "default": 172800,
                "description": "Task timeout in seconds in [3600, 259200], counted from `created_at`; an unfinished task is marked `expired`.",
            },
            "priority": {
                "type": "integer",
                "minimum": 0,
                "maximum": 9,
                "default": 0,
                "description": "Queue priority in [0, 9]; a higher value jumps ahead of lower-priority tasks on the same endpoint. Not supported with `service_tier=flex`.",
            },
            "safety_identifier": {
                "type": "string",
                "maxLength": 64,
                "description": "Stable unique identifier for the end user, at most 64 characters, used by the vendor for usage-policy detection.",
            },
            "tools": {
                "type": "array",
                "items": {"$ref": "#/components/schemas/ArkWebSearchTool"},
                "description": "Tools the model may call while generating the video.",
            },
        }

    def _ark_video_task_properties(self, vendor: str) -> dict[str, Any]:
        return {
            "id": {"type": "string", "description": f"{vendor} task id."},
            "model": {"type": "string", "description": "Model name and version that served the task."},
            "status": {
                "type": "string",
                "enum": ["queued", "running", "cancelled", "succeeded", "failed", "expired"],
                "description": "Task status.",
            },
            "content": {
                "allOf": [{"$ref": "#/components/schemas/ArkVideoTaskContent"}],
                "description": "Output content produced by the task. Only present once the task succeeds.",
            },
            "usage": {
                "allOf": [{"$ref": "#/components/schemas/ArkVideoUsage"}],
                "description": "Token usage of the request.",
            },
            "created_at": {"type": "integer", "description": "Task creation time as a Unix timestamp in seconds."},
            "updated_at": {"type": "integer", "description": "Last task status change as a Unix timestamp in seconds."},
            "seed": {"type": "integer", "description": "Seed value used by the request."},
            "resolution": {"type": "string", "description": "Output resolution tier."},
            "ratio": {"type": "string", "description": "Output aspect ratio."},
            "duration": {"type": "integer", "description": "Output duration in whole seconds; returned instead of `frames` when the request did not set `frames`."},
            "frames": {"type": "integer", "description": "Output frame count; returned instead of `duration` when the request set `frames`."},
            "framespersecond": {"type": "integer", "description": "Output frame rate."},
            "generate_audio": {"type": "boolean", "description": "Whether the output video carries synchronized audio."},
            "draft": {"type": "boolean", "description": "Whether the output is a draft (preview) video."},
            "execution_expires_after": {"type": "integer", "description": "Task timeout threshold in seconds."},
            "output_format": {"type": "string", "description": "Actual container format of the generated video (`mp4` or `mov`)."},
            "priority": {"type": "integer", "description": "Priority the task was submitted with."},
            "safety_identifier": {"type": "string", "description": "End-user identifier echoed from the create request."},
            "service_tier": {"type": "string", "description": "Service tier that processed the task."},
            "tools": {
                "type": "array",
                "items": {"$ref": "#/components/schemas/ArkWebSearchTool"},
                "description": "Tools the model actually used; omitted when no tool was used.",
            },
            "error": {
                "allOf": [{"$ref": "#/components/schemas/ProviderTaskError"}],
                "description": "Failure details. Null on success; populated with `code` and `message` on failure.",
            },
        }

    def _ark_image_request_properties(self, vendor: str) -> dict[str, Any]:
        return {
            "model": {"type": "string", "description": f"{vendor} image model id or endpoint id, for example doubao-seedream-5-0-pro-260628."},
            "prompt": {
                "type": "string",
                "description": "Image prompt. Required for image generation; optional for layer decomposition, where omitting it lets the model pick every major element.",
            },
            "image": {
                "oneOf": [
                    {"type": "string", "description": "A single reference image as a public URL or a data URL."},
                    {"type": "array", "items": {"type": "string"}, "description": "Reference images as public URLs or data URLs."},
                ],
                "description": "Optional reference image or images. Layer decomposition accepts exactly one image.",
            },
            "layer_decomposition": {
                "type": "boolean",
                "default": False,
                "description": "When true the model splits the input image into one base image plus up to 16 transparent PNG layers.",
            },
            "size": {
                "type": "string",
                "description": "Output size: a resolution tier such as `1K`, `1.5K`, `2K`, or `4K`, or explicit `<width>x<height>` pixels. Do not mix both forms.",
            },
            "optimize_prompt_options": {
                "type": "object",
                "additionalProperties": True,
                "description": "Prompt optimization configuration.",
                "properties": {
                    "mode": {
                        "type": "string",
                        "enum": ["standard", "fast"],
                        "default": "standard",
                        "description": "Prompt optimization mode; `fast` is only supported by Seedream 5.0 pro.",
                    },
                },
            },
            "output_format": {
                "type": "string",
                "enum": ["png", "jpeg"],
                "default": "jpeg",
                "description": "Output image format. Layer decomposition only applies this to the base image; layers are always PNG.",
            },
            "background": {
                "type": "string",
                "enum": ["transparent", "opaque"],
                "default": "opaque",
                "description": "Transparent-background mode. Requires a single transparent input image and forces PNG output.",
            },
            "response_format": {
                "type": "string",
                "enum": ["url", "b64_json"],
                "default": "url",
                "description": "Return a download URL or inline Base64 image data.",
            },
            "sequential_image_generation": {
                "type": "string",
                "enum": ["auto", "disabled"],
                "default": "disabled",
                "description": "Grouped-image generation: `auto` lets the model decide whether and how many images to return.",
            },
            "sequential_image_generation_options": {
                "type": "object",
                "additionalProperties": True,
                "description": "Grouped-image configuration; only effective when `sequential_image_generation` is `auto`.",
                "properties": {
                    "max_images": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 15,
                        "default": 15,
                        "description": "Maximum number of images in the group in [1, 15]; reference images plus outputs may not exceed 15.",
                    },
                },
            },
            "stream": {
                "type": "boolean",
                "default": False,
                "description": "When true the response streams one event per generated image instead of one final body.",
            },
            "tools": {
                "type": "array",
                "items": {"$ref": "#/components/schemas/ArkWebSearchTool"},
                "description": "Tools the model may call while generating the image.",
            },
            "watermark": {
                "type": "boolean",
                "default": True,
                "description": "When true the vendor adds its AI-generated watermark to the image.",
            },
        }

    def _ark_image_response_properties(self, vendor: str) -> dict[str, Any]:
        return {
            "created": {"type": "integer", "description": "Request creation time as a Unix timestamp in seconds."},
            "model": {"type": "string", "description": "Model id that served the request."},
            "data": {
                "type": "array",
                "items": {"$ref": "#/components/schemas/ArkImageGenerationData"},
                "description": "Generated image records.",
            },
            "usage": {
                "allOf": [{"$ref": "#/components/schemas/ArkImageUsage"}],
                "description": "Generated image usage.",
            },
            "tools": {
                "type": "array",
                "items": {"$ref": "#/components/schemas/ArkWebSearchTool"},
                "description": "Tools the model actually called.",
            },
            "error": {
                "allOf": [{"$ref": "#/components/schemas/ProviderTaskError"}],
                "description": "Top-level error returned when the request produced no image at all.",
            },
        }

    def _vidu_image_request_properties(self) -> dict[str, Any]:
        return {
            "model": {"type": "string", "description": "Vidu image model name accepted by the upstream account."},
            "prompt": {"type": "string", "description": "Text prompt sent to the Vidu API."},
            "aspect_ratio": {"type": "string", "description": "Requested output aspect ratio."},
            "resolution": {"type": "string", "description": "Requested output resolution, for example `1080p`, `2K`, or `4K`."},
            "seed": {"type": "integer", "format": "int64", "description": "Optional deterministic seed."},
            "bgm": {"type": "boolean", "description": "Whether to add generated background music."},
            "off_peak": {"type": "boolean", "description": "Off-peak generation at a lower price."},
            "payload": {"type": "string", "maxLength": 1048576, "description": "Opaque payload forwarded to Vidu and echoed back by task queries."},
            "callback_url": {"type": "string", "description": "Optional callback URL sent to Vidu."},
        }

    def _vidu_task_properties(self, object_name: str) -> dict[str, Any]:
        return {
            "task_id": {"type": "string", "description": f"Vidu {object_name} task identifier."},
            "state": {"type": "string", "enum": ["created", "queueing", "processing", "success", "failed"], "description": "Vidu task state."},
            "model": {"type": "string", "description": "Vidu model used by the task."},
            "prompt": {"type": "string", "description": "Prompt echoed back by Vidu."},
            "duration": {"type": "integer", "description": "Requested duration echoed back by Vidu."},
            "seed": {"type": "integer", "description": "Seed used by Vidu."},
            "aspect_ratio": {"type": "string", "description": "Requested aspect ratio echoed back by Vidu."},
            "resolution": {"type": "string", "description": "Requested resolution echoed back by Vidu."},
            "payload": {"type": "string", "description": "Opaque payload echoed back by Vidu."},
            "off_peak": {"type": "boolean", "description": "Whether off-peak mode was used."},
            "credits": {"type": "integer", "description": "Credits consumed by the task."},
            "watermark": {"type": "boolean", "description": "Whether the task requested a watermark."},
            "err_code": {"type": "string", "description": "Vidu error code when the task failed."},
            "created_at": {"type": "string", "description": "Task creation timestamp."},
            "creations": {"type": "array", "items": {"$ref": "#/components/schemas/ViduCreation"}, "description": "Generated media records when included by Vidu."},
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate Cloud Router gateway OpenAPI spec.")
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="sdkwork-cloudrouter root directory")
    parser.add_argument("--output", type=Path, default=None, help="Gateway OpenAPI output path")
    parser.add_argument("--check", action="store_true", help="validate generated gateway OpenAPI spec is current")
    args = parser.parse_args()

    generator = CloudRouterGatewayOpenApiGenerator(root=args.root, output_path=args.output)
    if args.check:
        result = generator.check()
        if result.ok:
            print("Cloud Router gateway OpenAPI spec is current")
            return 0
        for message in result.messages:
            print(message)
        return 1

    output = generator.write()
    print(f"Wrote Cloud Router gateway OpenAPI spec to {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
