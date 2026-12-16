use serde::{Deserialize, Serialize};

/// One weekly peak window, evaluated in the schedule time zone.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupBillingPeakWindow {
    /// ISO weekdays the window starts on (1 = Monday .. 7 = Sunday). Sorted and deduplicated on save.
    #[serde(rename = "daysOfWeek")]
    pub days_of_week: Vec<i64>,

    /// 0 when the window ends on the same day, 1 when it crosses midnight and ends on the next day.
    #[serde(rename = "endDayOffset")]
    pub end_day_offset: i64,

    /// Window end (exclusive) as HH:mm:ss wall-clock time in the schedule time zone.
    #[serde(rename = "endTime")]
    pub end_time: String,

    /// True when the window only applies on holiday dates.
    #[serde(rename = "holidayOnly")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub holiday_only: Option<bool>,

    /// Window start (inclusive) as HH:mm:ss wall-clock time in the schedule time zone.
    #[serde(rename = "startTime")]
    pub start_time: String,

    /// Stable identifier of the window, unique within the schedule; generated when omitted.
    #[serde(rename = "windowCode")]
    pub window_code: String,
}
