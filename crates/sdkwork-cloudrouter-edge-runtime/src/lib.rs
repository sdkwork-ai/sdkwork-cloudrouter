//! Clippy waivers, crate-wide with reasoning (release-notes 0.4.12):
//! - `result_large_err`: axum `Response` values are inherent to route
//!   handlers returning `Result<_, GatewayAuthError>`; boxing the error
//!   variant would churn every signature for no runtime benefit.
//! - `too_many_arguments`: route assembly and relay dependency injection
//!   pass many same-typed collaborators; a config struct would obscure
//!   the wiring without changing behavior.
//! - `large_enum_variant`: `GatewayIdentity::Forward(Response)` vs token
//!   variants — the enum is constructed once per request on the auth path.
#![allow(
    clippy::result_large_err,
    clippy::too_many_arguments,
    clippy::large_enum_variant
)]

mod async_usage_wiring;
mod call_chain;
pub mod edge_server;
pub mod discovery_registration;
mod edge_server_runtime_config;
mod gateway_api_key_auth;
mod gateway_balance_account;
mod gateway_billing_account;
pub mod generations_pricing_bridge;
mod iam_auth_token_authenticator;
mod iam_auth_token_cache;
mod internal_gateway_replay_store;
mod invocation_dispatcher;
mod invocation_http;
mod invocation_provider_adapter;
mod invocation_router;
mod invocation_sticky_store;
mod invocation_stream;
mod mock_dispatcher;
mod openai_passthrough_routes;
mod passthrough;
mod protocol_error;
mod provider_account_auth;
pub mod provider_adapter_transport;
mod provider_passthrough_transport;
mod request_identity;
pub mod runtime;

pub use async_usage_wiring::{build_async_usage_worker, spawn_async_usage_worker};
pub use call_chain::{CallChainInterceptor, StaticChainPolicyResolver};
pub use edge_server::{
    all_in_one_edge_router_from_env, edge_server_router,
    edge_server_router_with_in_process_upstreams, serve,
    serve_all_in_one_edge_server_with_runtime_config, serve_edge_server,
    serve_edge_server_with_runtime_config, serve_with_runtime_config, EdgeInProcessUpstreams,
    EdgeServerConfig,
};
pub use edge_server_runtime_config::{
    edge_server_config_from_env_or_runtime_toml, edge_server_enabled,
};
pub use invocation_dispatcher::InvocationHttpDispatcher;
pub use gateway_billing_account::PostgresGatewayBillingStore;
pub use mock_dispatcher::MockAwareInvocationDispatcher;
pub use invocation_router::{
    invocation_policy_guard_from_runtime_toml_with_instance_count,
    invocation_router_with_catalog_api_key_hasher_and_dispatcher,
    invocation_router_with_catalog_api_key_hasher_dispatcher_and_secret_resolver,
    invocation_router_with_catalog_api_key_hasher_dispatcher_secret_resolver_and_sticky_store,
    invocation_router_with_full_pipeline,
    invocation_router_with_full_pipeline_and_provider_adapter_config,
    invocation_router_with_full_pipeline_and_trust_forwarded_headers,
    invocation_router_with_full_pipeline_provider_adapter_and_tenant_inflight,
    InvocationRouterOptions,
};
#[rustfmt::skip]
pub use openai_passthrough_routes::{openai_compatible_passthrough_paths, openai_method_passthrough_paths, stored_chat_completion_passthrough_paths};
#[rustfmt::skip]
pub use passthrough::{
    authenticated_provider_native_passthrough_router_with_adapter_config,
    gateway_passthrough_router,
    provider_native_passthrough_providers,
    router_with_provider_passthrough_and_adapter_config,
    router_with_provider_passthrough_and_adapter_config_for_development,
    router_with_provider_passthrough_config,
    router_with_provider_passthrough_config_for_development,
};
#[rustfmt::skip]
pub use runtime::{
    router_from_env, router_with_database_and_api_key_config,
    router_with_database_api_key_and_provider_configs,
    router_with_database_api_key_provider_configs_and_adapter_config,
    router_with_database_api_key_and_provider_relay_config,
    router_with_database_api_key_provider_configs_and_usage_settlement_worker_config,
    router_with_optional_database_api_key_and_provider_configs, router_with_optional_database_api_key_and_provider_relay_config,
    router_with_optional_database_config, router_with_product_catalog_and_api_key_hasher, router_with_product_catalog_api_key_hasher_and_chat_completion_relay,
    router_with_product_catalog_api_key_hasher_and_chat_completion_streaming_relay,
    router_with_product_catalog_api_key_hasher_and_embeddings_relay,
    router_with_product_catalog_api_key_hasher_and_responses_relay,
    router_with_product_catalog_api_key_hasher_and_responses_relays, GatewayRouterError,
};

pub const SERVICE_NAME: &str = "sdkwork-cloudrouter-edge-runtime";

pub fn router() -> axum::Router {
    router_with_database_status_and_passthrough_placeholder(None, true, None, None)
}

pub(crate) fn router_with_database_status_and_passthrough_placeholder(
    config: Option<&sdkwork_cloudrouter_config::DatabaseConfig>,
    include_passthrough_placeholder: bool,
    readiness_check: Option<sdkwork_cloudrouter_http::ReadinessCheckFn>,
    deployment_mode: Option<sdkwork_cloudrouter_config::DeploymentMode>,
) -> axum::Router {
    let router = match deployment_mode {
        Some(deployment_mode) => {
            sdkwork_cloudrouter_http::service_router_with_database_config_readiness_check_and_deployment_mode(
                SERVICE_NAME,
                config,
                readiness_check,
                deployment_mode,
            )
        }
        None => sdkwork_cloudrouter_http::service_router_with_database_config_and_readiness_check(
            SERVICE_NAME,
            config,
            readiness_check,
        ),
    };
    if include_passthrough_placeholder {
        router.merge(passthrough::gateway_passthrough_router())
    } else {
        router
    }
}
