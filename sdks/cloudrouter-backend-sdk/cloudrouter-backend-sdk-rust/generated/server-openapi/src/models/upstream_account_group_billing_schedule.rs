use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupBillingPeakWindow};

/// Peak/off-peak schedule: which wall-clock hours count as peak for one account group, and in which time zone those hours are read. All values are locale-free codes (IANA zone name, ISO weekdays 1=Monday..7=Sunday, HH:mm:ss wall-clock), so the schedule never has to be rewritten when the console language changes.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupBillingSchedule {
    /// Local calendar dates (YYYY-MM-DD) priced at the off-peak rate for the whole day, even when the date falls inside a peak window.
    #[serde(rename = "holidayDates")]
    pub holiday_dates: Vec<String>,

    /// Weekly windows that are priced at the peak multiplier. Empty means no peak hours, so the group is priced at the off-peak multiplier at all times when mode is time_window.
    #[serde(rename = "peakWindows")]
    pub peak_windows: Vec<UpstreamAccountGroupBillingPeakWindow>,

    /// IANA time zone the peak windows are evaluated in, for example Asia/Shanghai or America/New_York. Required when peakWindows is not empty.
    #[serde(rename = "timeZone")]
    pub time_zone: String,
}
