use std::future::Future;
use std::pin::Pin;

use serde::Serialize;

use crate::domain::DomainResult;

pub type AppNotificationFuture<'a, T> = Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AppNotificationSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppNotificationQuery {
    pub subject: AppNotificationSubject,
    pub app_id: String,
    pub include_archived: bool,
    pub cursor: Option<AppNotificationCursor>,
    pub page_size: i64,
}

/// Keyset position in the inbox order `(read_sort ASC, priority DESC,
/// sort_time DESC, sort_id DESC)`. `sort_time_micros` is epoch microseconds
/// of `COALESCE(published_at, created_at)`; `sort_id` is the message id.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppNotificationCursor {
    pub read_sort: i64,
    pub priority: i64,
    pub sort_time_micros: i64,
    pub sort_id: i64,
}

/// Bounded cursor page. `next_cursor` is set only when `has_more` is true.
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppNotificationItems {
    pub items: Vec<AppNotificationItem>,
    pub next_cursor: Option<AppNotificationCursor>,
    pub has_more: bool,
    pub page_size: i64,
}

impl AppNotificationItems {
    pub fn new(
        items: Vec<AppNotificationItem>,
        next_cursor: Option<AppNotificationCursor>,
        has_more: bool,
        page_size: i64,
    ) -> Self {
        Self {
            items,
            next_cursor,
            has_more,
            page_size,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppNotificationItem {
    pub id: String,
    pub app_id: String,
    pub title: String,
    pub desc: String,
    pub content: String,
    pub time: String,
    #[serde(rename = "type")]
    pub message_type: String,
    pub read: bool,
    pub show_as_popup: bool,
    pub popup_seen: bool,
    pub archived: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MarkAppNotificationPopupSeenCommand {
    pub subject: AppNotificationSubject,
    pub app_id: String,
    pub notification_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AcknowledgeAppNotificationCommand {
    pub subject: AppNotificationSubject,
    pub app_id: String,
    pub notification_id: String,
}

pub trait AppNotificationStore {
    fn list_notifications<'a>(
        &'a self,
        query: AppNotificationQuery,
    ) -> AppNotificationFuture<'a, AppNotificationItems>;

    fn mark_popup_seen<'a>(
        &'a self,
        command: MarkAppNotificationPopupSeenCommand,
    ) -> AppNotificationFuture<'a, ()>;

    fn acknowledge<'a>(
        &'a self,
        command: AcknowledgeAppNotificationCommand,
    ) -> AppNotificationFuture<'a, ()>;
}
