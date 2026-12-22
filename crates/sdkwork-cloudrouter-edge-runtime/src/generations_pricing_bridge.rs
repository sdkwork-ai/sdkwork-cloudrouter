//! Process-local handoff of the Cloud Router credit estimator to a host that
//! composes the Generations app surface as a separate module.
//!
//! The estimator owns no state of its own: it reads the same refreshable
//! pricing catalog and PostgreSQL pool the invocation pipeline charges with.
//! The Cloud Router runtime installs the estimator once, when it builds that
//! catalog, and a gateway that mounts Generations extracts the same instance
//! for its `GenerationPricingPort`. A deployment that does not compose Cloud
//! Router must keep the Generations endpoint unconfigured (501) rather than
//! rebuild a second, stale price catalog.

use std::sync::{Arc, OnceLock};

use sdkwork_cloudrouter_router_service::application::SqlGenerationsPricingEstimator;

static SHARED_GENERATIONS_PRICING_ESTIMATOR: OnceLock<Arc<SqlGenerationsPricingEstimator>> =
    OnceLock::new();

/// Publishes the estimator built from the runtime's shared pricing catalog.
///
/// Returns `false` when a runtime already installed one; the first catalog
/// stays authoritative so two entrypoints in one process never price the same
/// request from different snapshots.
#[must_use]
pub fn install_generations_pricing_estimator(
    estimator: Arc<SqlGenerationsPricingEstimator>,
) -> bool {
    SHARED_GENERATIONS_PRICING_ESTIMATOR.set(estimator).is_ok()
}

/// Returns the estimator installed by the Cloud Router runtime, if any.
#[must_use]
pub fn shared_generations_pricing_estimator() -> Option<Arc<SqlGenerationsPricingEstimator>> {
    SHARED_GENERATIONS_PRICING_ESTIMATOR.get().cloned()
}
