use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// Settlement chart point schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct SettlementChartPoint {
    /// Audio field on settlement chart point.
    pub audio: MediaResource,

    /// Day field on settlement chart point.
    pub day: String,

    /// Image field on settlement chart point.
    pub image: MediaResource,

    /// Music field on settlement chart point.
    pub music: MediaResource,

    /// Text field on settlement chart point.
    pub text: String,

    /// Video field on settlement chart point.
    pub video: MediaResource,
}
