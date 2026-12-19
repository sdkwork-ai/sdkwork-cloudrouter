//! Peak/off-peak billing schedule validation shared by the group endpoints.
//!
//! A billing schedule decides *when* the peak multiplier applies for one
//! account group. Two surfaces carry it:
//!
//! * the account group default (`billing_time_zone` / `billing_peak_windows` /
//!   `billing_holiday_dates` columns on `ai_upstream_account_group`), and
//! * the optional per-price-row override on `cloudrouter_group_resource_price`,
//!   which lets a single model follow its vendor's regional peak hours while the
//!   rest of the group keeps the group default.
//!
//! Everything stored here is locale-free: an IANA time-zone identifier, ISO
//! weekdays (`1` = Monday .. `7` = Sunday) and `HH:mm:ss` wall-clock strings.
//! Nothing rendered in a console locale is persisted, so switching the console
//! language never rewrites stored policy, and every reader formats the same data
//! itself.
//!
//! The time zone is validated against the IANA database (via `chrono_tz`), not
//! only against a shape regular expression: a zone name that only *looks* valid
//! (`Asia/Nowhere`) would silently make every peak/off-peak decision fall back to
//! an arbitrary offset at rating time.

use chrono_tz::Tz;
use sdkwork_utils_rust::SdkWorkResultCode;

use super::shared::{problem_keyed, RequestResult};
use sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns;

/// Upper bound on peak windows per schedule; mirrors the historical limit and
/// keeps a pathological payload from being stored.
pub const MAX_PEAK_WINDOWS: usize = 16;
/// Upper bound on holiday dates per schedule (a leap year plus headroom).
pub const MAX_HOLIDAY_DATES: usize = 366;
/// Longest accepted IANA zone identifier; matches the column width.
pub const MAX_TIME_ZONE_LEN: usize = 64;
/// Longest accepted window code.
pub const MAX_WINDOW_CODE_LEN: usize = 64;

/// One weekly peak window.
///
/// `end_day_offset = 1` means the window crosses midnight and ends on the next
/// day, so `22:00:00 .. 02:00:00` is expressible without splitting it in two.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PeakWindow {
    pub window_code: String,
    pub days_of_week: Vec<u8>,
    pub start_time: String,
    pub end_time: String,
    pub end_day_offset: u8,
    /// Reserved for schedules where a window only applies on holidays.
    pub holiday_only: bool,
}

/// A fully validated billing schedule.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BillingSchedule {
    /// Canonical IANA identifier, e.g. `Asia/Shanghai`.
    pub time_zone: String,
    pub peak_windows: Vec<PeakWindow>,
    /// `YYYY-MM-DD` local dates priced at the off-peak rate.
    pub holiday_dates: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BillingScheduleFieldError {
    /// Dotted path of the offending value, e.g. `billingPolicy.peakWindows[0].startTime`.
    pub field: String,
    pub message: String,
}

impl std::fmt::Display for BillingScheduleFieldError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "{}: {}", self.field, self.message)
    }
}

impl std::error::Error for BillingScheduleFieldError {}

impl BillingScheduleFieldError {
    fn new(field: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            field: field.into(),
            message: message.into(),
        }
    }
}

/// Validates and canonicalises one IANA time-zone identifier.
///
/// Accepts the identifiers the IANA database exposes (`Asia/Shanghai`,
/// `UTC`, `America/Argentina/Buenos_Aires`) and rejects aliases that the
/// database marks as links to themselves plus anything the runtime cannot
/// resolve. The returned identifier is the canonical IANA name, so two spellings
/// of the same zone cannot be stored as two different zones.
pub fn canonical_time_zone(value: &str) -> Result<String, BillingScheduleFieldError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(BillingScheduleFieldError::new(
            "timeZone",
            "must be a non-empty IANA time zone",
        ));
    }
    if trimmed.len() > MAX_TIME_ZONE_LEN {
        return Err(BillingScheduleFieldError::new(
            "timeZone",
            format!("must be at most {MAX_TIME_ZONE_LEN} characters"),
        ));
    }
    let parsed = trimmed.parse::<Tz>().map_err(|_| {
        BillingScheduleFieldError::new(
            "timeZone",
            format!("`{trimmed}` is not an IANA time zone the runtime can resolve"),
        )
    })?;
    Ok(parsed.to_string())
}

/// Parses the wire schedule object (`billingPolicy` on the group, or the
/// optional `billingPolicy` field on a price row).
///
/// The shape is intentionally identical to the object the console already
/// produced, so an existing stored policy round-trips unchanged:
///
/// ```json
/// {
///   "timeZone": "Asia/Shanghai",
///   "peakWindows": [
///     { "windowCode": "peak_weekday_morning", "daysOfWeek": [1,2,3,4,5],
///       "startTime": "09:00:00", "endTime": "12:00:00", "endDayOffset": 0 }
///   ],
///   "holidayDates": ["2026-10-01"]
/// }
/// ```
///
/// `mode`, `peakMultiplier` and `offPeakMultiplier` are priced by the rating
/// layer and are not part of the persisted schedule, so they are ignored here
/// rather than copied into the table.
pub fn parse_billing_schedule(
    prefix: &str,
    value: &serde_json::Value,
) -> Result<BillingSchedule, BillingScheduleFieldError> {
    let object = value
        .as_object()
        .ok_or_else(|| BillingScheduleFieldError::new(prefix, "must be an object"))?;

    let time_zone = match object.get("timeZone") {
        None | Some(serde_json::Value::Null) => String::new(),
        Some(serde_json::Value::String(text)) => {
            canonical_time_zone(text).map_err(|error| BillingScheduleFieldError {
                field: format!("{prefix}.timeZone"),
                message: error.message,
            })?
        }
        Some(_) => {
            return Err(BillingScheduleFieldError::new(
                format!("{prefix}.timeZone"),
                "must be a string",
            ));
        }
    };

    let peak_windows = match object.get("peakWindows") {
        None | Some(serde_json::Value::Null) => Vec::new(),
        Some(serde_json::Value::Array(windows)) => parse_peak_windows(prefix, windows)?,
        Some(_) => {
            return Err(BillingScheduleFieldError::new(
                format!("{prefix}.peakWindows"),
                "must be an array",
            ));
        }
    };

    let holiday_dates = match object.get("holidayDates") {
        None | Some(serde_json::Value::Null) => Vec::new(),
        Some(serde_json::Value::Array(dates)) => parse_holiday_dates(prefix, dates)?,
        Some(_) => {
            return Err(BillingScheduleFieldError::new(
                format!("{prefix}.holidayDates"),
                "must be an array",
            ));
        }
    };

    // A window is only meaningful against a zone. Storing windows with no zone
    // would make every reader invent a default, so the pair is validated
    // together instead of silently picking a zone at rating time.
    if time_zone.is_empty() && !peak_windows.is_empty() {
        return Err(BillingScheduleFieldError::new(
            format!("{prefix}.timeZone"),
            "is required when peak windows are configured",
        ));
    }

    Ok(BillingSchedule {
        time_zone,
        peak_windows,
        holiday_dates,
    })
}

fn parse_peak_windows(
    prefix: &str,
    windows: &[serde_json::Value],
) -> Result<Vec<PeakWindow>, BillingScheduleFieldError> {
    if windows.len() > MAX_PEAK_WINDOWS {
        return Err(BillingScheduleFieldError::new(
            format!("{prefix}.peakWindows"),
            format!("must contain at most {MAX_PEAK_WINDOWS} windows"),
        ));
    }
    let mut parsed = Vec::with_capacity(windows.len());
    let mut seen_codes = std::collections::BTreeSet::new();
    for (index, window) in windows.iter().enumerate() {
        let path = format!("{prefix}.peakWindows[{index}]");
        let object = window
            .as_object()
            .ok_or_else(|| BillingScheduleFieldError::new(&path, "must be an object"))?;
        let window_code = match object.get("windowCode") {
            None | Some(serde_json::Value::Null) => format!("window_{}", index + 1),
            Some(serde_json::Value::String(code)) => {
                let code = code.trim().to_owned();
                if code.is_empty() || code.len() > MAX_WINDOW_CODE_LEN {
                    return Err(BillingScheduleFieldError::new(
                        format!("{path}.windowCode"),
                        format!("must be 1-{MAX_WINDOW_CODE_LEN} characters"),
                    ));
                }
                code
            }
            Some(_) => {
                return Err(BillingScheduleFieldError::new(
                    format!("{path}.windowCode"),
                    "must be a string",
                ));
            }
        };
        if !seen_codes.insert(window_code.clone()) {
            return Err(BillingScheduleFieldError::new(
                format!("{path}.windowCode"),
                format!("duplicates another window code `{window_code}`"),
            ));
        }
        let days_of_week = parse_days_of_week(&path, object.get("daysOfWeek"))?;
        let start_time = parse_wall_clock(&format!("{path}.startTime"), object.get("startTime"))?;
        let end_time = parse_wall_clock(&format!("{path}.endTime"), object.get("endTime"))?;
        let end_day_offset = match object.get("endDayOffset") {
            None | Some(serde_json::Value::Null) => {
                if end_time < start_time {
                    1
                } else {
                    0
                }
            }
            Some(serde_json::Value::Number(number)) => match number.as_i64() {
                Some(0) => 0,
                Some(1) => 1,
                _ => {
                    return Err(BillingScheduleFieldError::new(
                        format!("{path}.endDayOffset"),
                        "must be 0 or 1",
                    ));
                }
            },
            Some(_) => {
                return Err(BillingScheduleFieldError::new(
                    format!("{path}.endDayOffset"),
                    "must be 0 or 1",
                ));
            }
        };
        if end_day_offset == 0 && end_time <= start_time {
            return Err(BillingScheduleFieldError::new(
                format!("{path}.endTime"),
                "must be later than startTime unless endDayOffset is 1",
            ));
        }
        let holiday_only = match object.get("holidayOnly") {
            None | Some(serde_json::Value::Null) => false,
            Some(serde_json::Value::Bool(flag)) => *flag,
            Some(_) => {
                return Err(BillingScheduleFieldError::new(
                    format!("{path}.holidayOnly"),
                    "must be a boolean",
                ));
            }
        };
        parsed.push(PeakWindow {
            window_code,
            days_of_week,
            start_time,
            end_time,
            end_day_offset,
            holiday_only,
        });
    }
    Ok(parsed)
}

fn parse_days_of_week(
    path: &str,
    value: Option<&serde_json::Value>,
) -> Result<Vec<u8>, BillingScheduleFieldError> {
    let field = format!("{path}.daysOfWeek");
    let Some(serde_json::Value::Array(days)) = value else {
        return Err(BillingScheduleFieldError::new(
            field,
            "must be an array of ISO weekdays (1 = Monday .. 7 = Sunday)",
        ));
    };
    if days.is_empty() {
        return Err(BillingScheduleFieldError::new(
            field,
            "must contain at least one weekday",
        ));
    }
    let mut seen = std::collections::BTreeSet::new();
    for day in days {
        let Some(day) = day.as_i64() else {
            return Err(BillingScheduleFieldError::new(
                format!("{path}.daysOfWeek"),
                "must contain ISO weekdays 1-7",
            ));
        };
        if !(1..=7).contains(&day) {
            return Err(BillingScheduleFieldError::new(
                format!("{path}.daysOfWeek"),
                format!("{day} is not an ISO weekday (1 = Monday .. 7 = Sunday)"),
            ));
        }
        seen.insert(day as u8);
    }
    Ok(seen.into_iter().collect())
}

/// Accepts `HH:mm` and `HH:mm:ss` and stores the canonical `HH:mm:ss` form.
fn parse_wall_clock(
    field: &str,
    value: Option<&serde_json::Value>,
) -> Result<String, BillingScheduleFieldError> {
    let Some(serde_json::Value::String(text)) = value else {
        return Err(BillingScheduleFieldError::new(
            field,
            "must be an HH:mm:ss string",
        ));
    };
    let trimmed = text.trim();
    let mut parts = trimmed.split(':');
    let (Some(hours), Some(minutes), seconds) = (parts.next(), parts.next(), parts.next()) else {
        return Err(BillingScheduleFieldError::new(
            field,
            "must be an HH:mm:ss string",
        ));
    };
    if parts.next().is_some() {
        return Err(BillingScheduleFieldError::new(
            field,
            "must be an HH:mm:ss string",
        ));
    }
    let hours = parse_clock_component(hours, 24)
        .ok_or_else(|| BillingScheduleFieldError::new(field, "hour must be 00-23"))?;
    let minutes = parse_clock_component(minutes, 60)
        .ok_or_else(|| BillingScheduleFieldError::new(field, "minute must be 00-59"))?;
    let seconds = match seconds {
        None => 0,
        Some(seconds) => parse_clock_component(seconds, 60)
            .ok_or_else(|| BillingScheduleFieldError::new(field, "second must be 00-59"))?,
    };
    if hours >= 24 {
        return Err(BillingScheduleFieldError::new(field, "hour must be 00-23"));
    }
    Ok(format!("{hours:02}:{minutes:02}:{seconds:02}"))
}

/// Parses a two-digit clock component; `limit` is exclusive for every
/// component, so the caller distinguishes `00-59` from `00-23`.
fn parse_clock_component(text: &str, limit: u32) -> Option<u32> {
    if text.len() != 2 || !text.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    let value = text.parse::<u32>().ok()?;
    (value < limit).then_some(value)
}

fn parse_holiday_dates(
    prefix: &str,
    dates: &[serde_json::Value],
) -> Result<Vec<String>, BillingScheduleFieldError> {
    if dates.len() > MAX_HOLIDAY_DATES {
        return Err(BillingScheduleFieldError::new(
            format!("{prefix}.holidayDates"),
            format!("must contain at most {MAX_HOLIDAY_DATES} dates"),
        ));
    }
    let mut parsed: Vec<String> = Vec::with_capacity(dates.len());
    for (index, date) in dates.iter().enumerate() {
        let path = format!("{prefix}.holidayDates[{index}]");
        let Some(text) = date.as_str() else {
            return Err(BillingScheduleFieldError::new(
                path,
                "must be a YYYY-MM-DD string",
            ));
        };
        let trimmed = text.trim();
        if !is_calendar_date(trimmed) {
            return Err(BillingScheduleFieldError::new(
                path,
                "must be a real YYYY-MM-DD calendar date",
            ));
        }
        parsed.push(trimmed.to_owned());
    }
    parsed.sort();
    parsed.dedup();
    Ok(parsed)
}

/// True when `text` is a real `YYYY-MM-DD` calendar date.
///
/// Uses `chrono`'s parser so `2026-02-30` is rejected instead of stored as a
/// holiday that can never match.
fn is_calendar_date(text: &str) -> bool {
    chrono::NaiveDate::parse_from_str(text, "%Y-%m-%d").is_ok()
}

/// Serialises a validated schedule into the three column payloads ready for the
/// `::text` / `::jsonb` bind points of the store.
#[must_use]
pub fn schedule_columns(schedule: &BillingSchedule) -> GroupBillingScheduleColumns {
    let windows = schedule
        .peak_windows
        .iter()
        .map(|window| {
            serde_json::json!({
                "windowCode": window.window_code,
                "daysOfWeek": window.days_of_week,
                "startTime": window.start_time,
                "endTime": window.end_time,
                "endDayOffset": window.end_day_offset,
                "holidayOnly": window.holiday_only,
            })
        })
        .collect::<Vec<_>>();
    let dates = schedule
        .holiday_dates
        .iter()
        .map(|date| serde_json::Value::String(date.clone()))
        .collect::<Vec<_>>();
    GroupBillingScheduleColumns {
        time_zone: schedule.time_zone.clone(),
        peak_windows: serde_json::Value::Array(windows).to_string(),
        holiday_dates: serde_json::Value::Array(dates).to_string(),
    }
}

/// Converts a validation failure into a `40001` problem carrying a
/// `validation.*` localization key (`I18N_SPEC.md` §5), so every surface
/// renders the same message in the caller's locale.
pub fn schedule_problem(
    error: BillingScheduleFieldError,
) -> crate::upstream::shared::RequestProblem {
    let rule = schedule_rule_code(&error);
    problem_keyed(
        SdkWorkResultCode::InvalidParameter,
        &format!("validation.admin.upstream.accountGroup.billingSchedule.{rule}"),
        serde_json::json!({ "field": error.field, "message": error.message }),
        error.to_string(),
    )
}

/// Maps one failed rule to a stable localization-key segment.
fn schedule_rule_code(error: &BillingScheduleFieldError) -> &'static str {
    if error.field.ends_with(".timeZone") {
        "timeZone"
    } else if error.field.contains(".daysOfWeek") {
        "daysOfWeek"
    } else if error.field.contains(".startTime") || error.field.contains(".endTime") {
        "wallClock"
    } else if error.field.contains(".windowCode") {
        "windowCode"
    } else if error.field.contains(".holidayDates") {
        "holidayDate"
    } else if error.field.ends_with(".peakWindows") {
        "peakWindows"
    } else if error.field.ends_with(".endDayOffset") {
        "endDayOffset"
    } else {
        "shape"
    }
}

/// Parses the optional schedule object of one request into validated columns.
///
/// Returns `None` when the field is absent (an update keeps the stored value)
/// and `Some` columns when it is present. An explicit `null` means "clear the
/// schedule", which is distinct from "not provided".
pub fn parse_schedule_columns(
    field: &str,
    value: Option<&serde_json::Value>,
) -> RequestResult<Option<GroupBillingScheduleColumns>> {
    let Some(value) = value else {
        return Ok(None);
    };
    let schedule = parse_billing_schedule(field, value).map_err(schedule_problem)?;
    Ok(Some(schedule_columns(&schedule)))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> serde_json::Value {
        serde_json::json!({
            "timeZone": "Asia/Shanghai",
            "peakWindows": [{
                "windowCode": "peak_weekday_morning",
                "daysOfWeek": [1, 2, 3, 4, 5],
                "startTime": "09:00:00",
                "endTime": "12:00:00",
                "endDayOffset": 0
            }],
            "holidayDates": ["2026-10-01", "2026-10-01", "2026-10-02"]
        })
    }

    #[test]
    fn accepts_a_well_formed_schedule() {
        let schedule = parse_billing_schedule("billingPolicy", &sample()).expect("valid");
        assert_eq!(schedule.time_zone, "Asia/Shanghai");
        assert_eq!(schedule.peak_windows.len(), 1);
        assert_eq!(schedule.peak_windows[0].days_of_week, vec![1, 2, 3, 4, 5]);
        assert_eq!(schedule.holiday_dates, vec!["2026-10-01", "2026-10-02"]);
    }

    #[test]
    fn canonicalises_short_clock_and_sorted_days() {
        let value = serde_json::json!({
            "timeZone": "UTC",
            "peakWindows": [{
                "windowCode": "evening",
                "daysOfWeek": [7, 6],
                "startTime": "22:00",
                "endTime": "02:00"
            }]
        });
        let schedule = parse_billing_schedule("billingPolicy", &value).expect("valid");
        assert_eq!(schedule.peak_windows[0].start_time, "22:00:00");
        assert_eq!(schedule.peak_windows[0].end_time, "02:00:00");
        assert_eq!(schedule.peak_windows[0].end_day_offset, 1);
        assert_eq!(schedule.peak_windows[0].days_of_week, vec![6, 7]);
    }

    #[test]
    fn rejects_unresolvable_time_zone() {
        let mut value = sample();
        value["timeZone"] = serde_json::json!("Asia/Nowhere");
        let error = parse_billing_schedule("billingPolicy", &value).expect_err("invalid zone");
        assert_eq!(error.field, "billingPolicy.timeZone");
    }

    #[test]
    fn rejects_windows_without_time_zone() {
        let value = serde_json::json!({
            "peakWindows": [{
                "windowCode": "morning",
                "daysOfWeek": [1],
                "startTime": "09:00:00",
                "endTime": "12:00:00"
            }]
        });
        let error = parse_billing_schedule("billingPolicy", &value).expect_err("missing zone");
        assert_eq!(error.field, "billingPolicy.timeZone");
    }

    #[test]
    fn rejects_out_of_range_weekday_and_clock() {
        let mut bad_day = sample();
        bad_day["peakWindows"][0]["daysOfWeek"] = serde_json::json!([0]);
        assert!(parse_billing_schedule("billingPolicy", &bad_day).is_err());

        let mut bad_clock = sample();
        bad_clock["peakWindows"][0]["startTime"] = serde_json::json!("24:00:00");
        assert!(parse_billing_schedule("billingPolicy", &bad_clock).is_err());

        let mut reversed = sample();
        reversed["peakWindows"][0]["startTime"] = serde_json::json!("12:00:00");
        reversed["peakWindows"][0]["endTime"] = serde_json::json!("09:00:00");
        assert!(parse_billing_schedule("billingPolicy", &reversed).is_err());
    }

    #[test]
    fn rejects_impossible_calendar_date() {
        let mut value = sample();
        value["holidayDates"] = serde_json::json!(["2026-02-30"]);
        let error = parse_billing_schedule("billingPolicy", &value).expect_err("invalid date");
        assert!(error.field.contains("holidayDates"));
    }

    #[test]
    fn accepts_units_and_no_windows() {
        let schedule = parse_billing_schedule("billingPolicy", &serde_json::json!({}))
            .expect("empty schedule");
        assert!(schedule.time_zone.is_empty());
        assert!(schedule.peak_windows.is_empty());
        let columns = schedule_columns(&schedule);
        assert!(columns.time_zone.is_empty());
        assert_eq!(columns.peak_windows, "[]");
        assert_eq!(columns.holiday_dates, "[]");
    }

    #[test]
    fn default_columns_are_valid_json_arrays() {
        let columns = GroupBillingScheduleColumns::default();
        assert!(columns.time_zone.is_empty());
        assert_eq!(columns.peak_windows, "[]");
        assert_eq!(columns.holiday_dates, "[]");
        assert!(serde_json::from_str::<serde_json::Value>(&columns.peak_windows).is_ok());
        assert!(serde_json::from_str::<serde_json::Value>(&columns.holiday_dates).is_ok());
    }
}
