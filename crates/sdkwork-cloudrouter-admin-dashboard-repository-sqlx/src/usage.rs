//! Convert the scoped usage snapshot in one database pass. All relative dates are
//! determined by `dashboard_scope`, including bucket edges; no data cutoff or
//! scorecard is reused from another tenant. The JSON contains only bounded items.
use sqlx::{PgConnection, Row};

use crate::error::{RepositoryError, RepositoryResult, store_error};
use crate::types::{AdminDashboardRecentUsageItem, AdminDashboardSnapshot, AdminDashboardTrafficItem, AdminPieChartItem};
use crate::{modality, postgres::numeric_cell};

pub(super) const PROJECT: &str = r#""
"#;
