//! API assembly for sdkwork-cloudrouter.
//! Application bootstrap lives in `bootstrap.rs`; route inventory is in `assembly-manifest.json`.
// SDKWORK-ASSEMBLY-LIB-CUSTOM

mod bootstrap;
mod feeds_open_runtime;
mod generated;
mod generated_open_http_route_manifest;

pub use bootstrap::{
    assemble_api_router, assemble_api_router_with_iam_audiences, web_module,
    web_module_with_context, web_module_with_context_and_iam_audiences, ApiAssembly,
    ApiAssemblyContext,
};

/// Credit estimator the Cloud Router runtime built from its shared pricing
/// catalog, for a gateway that mounts the Generations app surface as a
/// separate module.
///
/// `None` means this process has not composed the Cloud Router runtime (or it
/// has not finished assembling); the caller keeps the Generations pricing port
/// unconfigured, which answers an honest `501` instead of a fabricated quote.
#[must_use]
pub fn generations_pricing_port(
) -> Option<std::sync::Arc<dyn sdkwork_api_generations_assembly::GenerationPricingPort>> {
    sdkwork_cloudrouter_edge_runtime::generations_pricing_bridge::shared_generations_pricing_estimator()
        .map(|estimator| {
            estimator as std::sync::Arc<
                dyn sdkwork_api_generations_assembly::GenerationPricingPort,
            >
        })
}

pub fn assembly_route_count() -> usize {
    generated::ROUTE_CRATE_COUNT
}

/// Database-free application-plane router used by thin distributed-profile
/// gateway hosts (health checks, smoke tests). Production serving uses
/// `assemble_api_router`, which composes the complete in-process upstreams.
pub fn lightweight_app_router() -> axum::Router {
    sdkwork_routes_cloudrouter_app_api::router()
}

/// Database-free backend-plane router used by thin distributed-profile
/// gateway hosts (health checks, smoke tests). Production serving uses
/// `assemble_api_router`, which composes the complete in-process upstreams.
pub fn lightweight_backend_router() -> axum::Router {
    sdkwork_routes_cloudrouter_backend_api::router()
}
