//! Static SQL contract tests for the admin auth-settings store.
//!
//! The login-credential lifetime is a security policy: the store must persist
//! it in the auth-settings snapshot and apply it to already-open IAM sessions
//! without ever extending them. These assertions keep the SQL shape reviewable
//! without requiring a live database.

const POSTGRES_ADMIN_AUTH_SETTINGS_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_auth_settings_store.rs");
const SQL_ADMIN_AUTH_SETTINGS: &str =
    include_str!("../src/infrastructure/sql/sql_admin_auth_settings.rs");

#[test]
fn auth_settings_payload_carries_the_login_lifetime() {
    assert!(SQL_ADMIN_AUTH_SETTINGS.contains("pub session_ttl_days: u32"));
    assert!(SQL_ADMIN_AUTH_SETTINGS.contains("session_ttl_days: value.session_ttl_days"));
    assert!(SQL_ADMIN_AUTH_SETTINGS.contains("session_ttl_seconds_from_payload"));
}

#[test]
fn tenant_login_lifetime_reads_the_newest_published_snapshot() {
    let source = POSTGRES_ADMIN_AUTH_SETTINGS_STORE;
    assert!(source.contains("resolve_tenant_auth_session_ttl_seconds"));
    assert!(source.contains("FROM ops_config_snapshot"));
    assert!(source.contains("AUTH_SETTINGS_SOURCE_TABLE"));
    assert!(source.contains("ORDER BY published_at DESC NULLS LAST"));
}

#[test]
fn saving_auth_settings_shortens_but_never_extends_active_sessions() {
    let source = POSTGRES_ADMIN_AUTH_SETTINGS_STORE;
    assert!(source.contains("UPDATE iam_session"));
    // `LEAST(saved_expiry, created_at + new_ttl)` is what makes a lifetime
    // decrease effective and a lifetime increase a no-op.
    assert!(source.contains("LEAST("));
    assert!(source.contains("created_at::timestamptz + make_interval(days => $3)"));
    assert!(source.contains("revoked_at IS NULL"));
    assert!(
        source.contains("expires_at::timestamptz > created_at::timestamptz + make_interval"),
        "only over-age active sessions may be rewritten"
    );
}
