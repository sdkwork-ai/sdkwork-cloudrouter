//! Shared refresh decision state for the in-memory routing/pricing catalog.
//!
//! Both the gateway edge runtime and the app API serve model-group membership,
//! routing, and pricing from their own
//! [`crate::infrastructure::sql::catalog::RefreshableSqlPricingCatalog`]. They
//! must react to the same database changes:
//!
//! * the full routing-config fingerprint moves when any routing/pricing table
//!   changes (for example a newly saved upstream API key);
//! * a failed probe reloads rather than skipping;
//! * an unchanged fingerprint still reloads periodically as a safety net for a
//!   write path that did not move any observed column.
//!
//! Keeping the decision state here prevents the two surfaces from drifting to
//! different "is the snapshot due?" rules again.

/// Reload even when the observed version is unchanged after this many probes.
/// At the gateway's default 15s interval this bounds eventual consistency at
/// about three minutes; any missed write is still picked up by the next full
/// reload instead of lingering until process restart.
pub const CATALOG_REFRESH_FALLBACK_TICKS: u64 = 12;

/// The last observed routing-config fingerprint and the number of skipped
/// probes since the last full snapshot load.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct CatalogRefreshDecisionState {
    pub last_seen_version: Option<String>,
    pub ticks_since_full_refresh: u64,
}

impl CatalogRefreshDecisionState {
    /// Record a successful snapshot reload. A failed probe (None) keeps the
    /// previously observed version so an unchanged later probe can still skip.
    pub fn after_catalog_refresh_success(self, observed_version: Option<String>) -> Self {
        Self {
            last_seen_version: observed_version.or(self.last_seen_version),
            ticks_since_full_refresh: 0,
        }
    }

    /// Record a skipped probe, advancing the periodic-fallback counter.
    pub fn after_catalog_refresh_skip(self, observed_version: Option<String>) -> Self {
        Self {
            last_seen_version: observed_version.or(self.last_seen_version),
            ticks_since_full_refresh: self.ticks_since_full_refresh.saturating_add(1),
        }
    }
}

/// Whether the in-memory snapshot should be rebuilt from PostgreSQL.
///
/// A missing probe result reloads: skipping on uncertainty would leave routing
/// membership stale indefinitely. A moved fingerprint reloads immediately, and
/// an unchanged fingerprint still reloads once the fallback tick is reached.
pub fn catalog_refresh_snapshot_due(
    state: &CatalogRefreshDecisionState,
    observed_version: Option<&str>,
) -> bool {
    match observed_version {
        None => true,
        Some(version) if state.last_seen_version.as_deref() != Some(version) => true,
        Some(_) => {
            state.ticks_since_full_refresh.saturating_add(1) >= CATALOG_REFRESH_FALLBACK_TICKS
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_refresh_refreshes_first_observed_version() {
        assert!(catalog_refresh_snapshot_due(
            &CatalogRefreshDecisionState::default(),
            Some("fingerprint-7")
        ));
    }

    #[test]
    fn catalog_refresh_skips_unchanged_version_before_fallback() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: 0,
        };

        assert!(!catalog_refresh_snapshot_due(&state, Some("fingerprint-7")));
        assert_eq!(
            CatalogRefreshDecisionState {
                last_seen_version: Some("fingerprint-7".to_owned()),
                ticks_since_full_refresh: 1,
            },
            state.after_catalog_refresh_skip(Some("fingerprint-7".to_owned()))
        );
    }

    #[test]
    fn catalog_refresh_refreshes_changed_version() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: 3,
        };

        assert!(catalog_refresh_snapshot_due(&state, Some("fingerprint-8")));
        assert_eq!(
            CatalogRefreshDecisionState {
                last_seen_version: Some("fingerprint-8".to_owned()),
                ticks_since_full_refresh: 0,
            },
            state.after_catalog_refresh_success(Some("fingerprint-8".to_owned()))
        );
    }

    #[test]
    fn catalog_refresh_refreshes_unchanged_version_on_fallback_tick() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: CATALOG_REFRESH_FALLBACK_TICKS - 1,
        };

        assert!(catalog_refresh_snapshot_due(&state, Some("fingerprint-7")));
    }

    #[test]
    fn catalog_refresh_refreshes_when_version_probe_fails() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: 0,
        };

        assert!(catalog_refresh_snapshot_due(&state, None));
        assert_eq!(
            CatalogRefreshDecisionState {
                last_seen_version: Some("fingerprint-7".to_owned()),
                ticks_since_full_refresh: 0,
            },
            state.after_catalog_refresh_success(None)
        );
    }
}
