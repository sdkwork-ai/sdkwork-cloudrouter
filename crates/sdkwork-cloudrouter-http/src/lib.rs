pub mod auth;
pub mod background_tasks;
pub mod contract_routes;
pub mod cors_policy_runtime;
pub mod error;
pub mod federated_database_env;
pub mod headers;
pub mod health;
pub mod locale;
pub mod metrics;
pub mod official_open_api_paths;
pub mod open_api_capability;
pub mod outbound_dns;
pub mod query_string;
pub mod readiness;
pub mod router;
pub mod rustls_provider;
pub mod shutdown;
#[cfg(test)]
pub mod signing_service;
pub mod tenant_isolation;
pub mod upstream_url;
pub mod web_bridge;
pub mod web_framework_compat;
pub mod web_security;

pub use auth::{
    app_request_subject_boundary, attach_trusted_request_subject,
    decode_app_session_token_claims_unverified, optional_app_request_subject,
    optional_app_request_subject_boundary, project_trusted_subject_for_legacy_handlers,
    remove_internal_trusted_subject_headers, sign_app_session_token_with_claims,
    sign_app_session_token_with_claims_and_secret, sign_app_session_token_with_claims_and_store,
    sign_trusted_request_subject, trusted_request_subject_boundary, verified_app_request_subject,
    verified_app_request_subject_async, verified_signed_trusted_request_subject,
    verify_app_session_authorization_header, verify_app_session_token,
    verify_app_session_token_claims, verify_app_session_token_claims_with_resolver,
    verify_app_session_token_claims_with_signing_secret,
    verify_dual_app_session_headers_with_resolver, ApiKeyCredential, ApiKeyCredentialSource,
    ApiKeyIdentity, ApiKeyIdentityError, AppSessionTokenClaims, AppSessionTokenError,
    AppSessionTokenKind, AppSubjectBoundaryConfig, QueryStringApiKeyPolicy, TrustedRequestSubject,
    TrustedRequestSubjectError, TrustedSubjectBoundaryError,
};
pub use background_tasks::{
    background_task_registry, track_background_task, BackgroundTaskGuard, BackgroundTaskRegistry,
};
pub use contract_routes::{
    app_openapi_response, backend_openapi_response, cloud_services_openapi_response,
    contract_fallback, gateway_openapi_response, openapi_schema_tabs_document,
    openapi_schema_tabs_response_for_surface, paas_openapi_response,
    payment_aggregate_openapi_response, APP_OPENAPI_PATH, BACKEND_OPENAPI_PATH,
    CLOUD_SERVICES_OPENAPI_DOCUMENT_JSON, CLOUD_SERVICES_OPENAPI_PATH, GATEWAY_OPENAPI_PATH,
    OPENAPI_SCHEMA_TABS_PATH, PAAS_OPENAPI_DOCUMENT_JSON, PAAS_OPENAPI_PATH,
    PAYMENT_AGGREGATE_OPENAPI_DOCUMENT_JSON, PAYMENT_AGGREGATE_OPENAPI_PATH,
};
pub use cors_policy_runtime::{
    cors_environment_is_production_like, cors_policy_change_subscription,
    ensure_cors_policy_change_listener, invalidate_shared_cors_policy_cache,
    load_stored_cors_policy, normalize_lifecycle_environment,
    resolve_cors_environment_from_process_env, resolve_cors_policy_tenant_scope,
    resolve_effective_cors_policy, shared_cors_policy_source, CloudRouterCorsPolicySource,
    CorsEffectivePolicy, CorsOriginSource, CorsResolvedOrigin, CorsStoredPolicy,
    CORS_LIFECYCLE_ENVIRONMENTS, CORS_POLICY_CACHE_TTL_SECS, CORS_POLICY_CHANGE_CHANNEL,
    CORS_POLICY_SOURCE_TABLE, CORS_POLICY_TENANT_SCOPE_ENV,
};
pub use error::{not_implemented_response, NotImplementedData};
pub use federated_database_env::{
    ensure_workspace_database_env_from_config, materialize_federated_database_env_from_config,
    materialize_federated_generations_gateway_env,
};
pub use headers::{
    default_security_headers, is_public_upstream_response_header,
    mark_gateway_generated_error_header, mark_gateway_generated_error_response,
    preserve_adapter_response_headers, preserve_safe_upstream_response_headers, redact_http_header,
    take_gateway_generated_error, take_gateway_generated_error_response,
    GATEWAY_GENERATED_ERROR_HEADER,
};
pub use locale::{
    embedded_message_catalog, interpolate_template, localize_problem_payload, normalize_locale_tag,
    parse_accept_language, with_request_locale, CloudRouterLocalePolicy, LocaleSource,
    RequestLocale,
};
pub use metrics::{
    configure_http_metrics_for_runtime, metrics, metrics_middleware, record_readiness_check,
    shared_http_metrics_registry,
};
pub use open_api_capability::{
    external_protocol_id_for_request, external_protocol_id_for_request_with_headers,
    open_api_capabilities_for_request, open_api_capabilities_for_request_with_headers,
    open_api_capability_for_request, open_api_capability_for_request_with_headers,
    open_api_capability_router, OpenApiCapability,
};
pub use outbound_dns::OutboundDnsResolver;
pub use query_string::{
    sanitize_sensitive_query, sanitize_sensitive_query_in_uri, upsert_query_parameter,
    QueryStringError,
};
pub use readiness::{combine_readiness_checks, ReadinessCheckFn};
pub use router::{
    service_router, service_router_with_contract_routes,
    service_router_with_contract_routes_and_database_config, service_router_with_database_config,
    service_router_with_database_config_and_readiness_check,
    service_router_with_database_config_readiness_check_and_deployment_mode,
    service_router_with_deployment_mode,
    service_router_with_filtered_contract_routes_and_database_config,
    service_router_with_filtered_contract_routes_database_config_and_readiness_check,
    service_router_with_filtered_contract_routes_database_config_readiness_check_and_deployment_mode,
    ContractOperationFilter,
};
pub use rustls_provider::ensure_rustls_crypto_provider;
pub use sdkwork_cloudrouter_contract::{ApiSurface, ContractOperation};
pub use sdkwork_iam_web_adapter::TenantSigningKeyResolver;
pub use shutdown::{
    serve_with_graceful_shutdown_deadline, subscribe_shutdown_signal, wait_for_shutdown_signal,
    DEFAULT_GRACEFUL_SHUTDOWN_DEADLINE,
};
#[cfg(test)]
pub use signing_service::{
    InMemorySigningKeyStore, SessionTokenSigningService, SigningServiceConfig, TokenWithKid,
};
pub use tenant_isolation::{
    ensure_row_tenant_matches, record_tenant_isolation_violation, TenantIsolationViolation,
};
pub use upstream_url::{path_carries_version_prefix, upstream_path_without_version_duplication};
pub use web_bridge::{
    authenticated_principal_failed_trusted_subject_projection,
    inject_legacy_handler_context_from_web_context, trusted_request_subject_from_web_context,
};
pub use web_framework_compat::{
    apply_app_subject_boundary_if_legacy, apply_optional_app_subject_boundary_if_legacy,
    cloud_web_framework_enabled_from_env, ensure_production_web_framework_security_policy,
    merge_federated_app_capability_router,
    merge_federated_app_capability_router_with_optional_auth,
    merge_web_framework_scoped_app_read_router, merge_web_framework_scoped_app_router,
    project_trusted_subject_from_web_request_context,
};
pub use web_security::{
    cloud_service_security_policy, resolve_cloud_web_environment_from_process_env,
};
